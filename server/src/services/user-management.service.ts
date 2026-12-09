import { Prisma, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/apiError';
import { PaginationMeta } from '../utils/apiResponse';
import { ListUsersQuery, UpdateUserInput } from '../validators/user-management.validator';
import { SAFE_USER_SELECT } from './auth.service';

export async function listUsers(query: ListUsersQuery) {
  const where: Prisma.UserWhereInput = query.search
    ? {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ],
      }
    : {};
  const skip = (query.page - 1) * query.limit;
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: SAFE_USER_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip,
      take: query.limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    } satisfies PaginationMeta,
  };
}

export async function getManagedUser(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...SAFE_USER_SELECT,
      _count: {
        select: {
          transactions: true,
          paymentVerifications: true,
          checkedInTickets: true,
        },
      },
    },
  });
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  return user;
}

export async function updateManagedUser(id: string, input: UpdateUserInput) {
  const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  const email = input.email?.trim().toLowerCase();
  if (email) {
    const duplicate = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (duplicate && duplicate.id !== id) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }
  }

  try {
    return await prisma.user.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(email ? { email } : {}),
      },
      select: SAFE_USER_SELECT,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }
    throw error;
  }
}

export async function deleteManagedUser(id: string, administratorId: string) {
  if (id === administratorId) {
    throw new AppError('Administrators cannot delete their own account', 409, 'CANNOT_DELETE_SELF');
  }

  return prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });
    if (!target) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    if (target.role === Role.ADMIN) {
      const administratorCount = await tx.user.count({ where: { role: Role.ADMIN } });
      if (administratorCount <= 1) {
        throw new AppError('The last administrator cannot be deleted', 409, 'LAST_ADMIN');
      }
    }

    const [transactionCount, verificationCount, checkedInTicketCount] = await Promise.all([
      tx.transaction.count({ where: { userId: id } }),
      tx.paymentVerificationLog.count({ where: { administratorId: id } }),
      tx.ticket.count({ where: { checkedInById: id } }),
    ]);
    if (transactionCount + verificationCount + checkedInTicketCount > 0) {
      throw new AppError(
        'This user has transaction, payment-audit, or check-in history and cannot be deleted',
        409,
        'USER_HAS_HISTORY',
      );
    }

    await tx.user.delete({ where: { id } });
    return { deleted: true as const, id };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
