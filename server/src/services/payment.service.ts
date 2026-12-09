import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { Prisma, TransactionStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../utils/apiError';
import { loadReceiptFile, removeReceiptFile, saveReceiptFile } from '../utils/receiptStorage';
import { issueTicketsForVerifiedTransaction } from './ticket.service';

function detectMime(buffer: Buffer): string | null {
  if (buffer.length >= 4 && buffer.subarray(0, 4).toString() === '%PDF') return 'application/pdf';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function submitPaymentProof(transactionId: string, userId: string, file: Express.Multer.File) {
  const mimeType = detectMime(file.buffer);
  if (!mimeType || mimeType !== file.mimetype) {
    throw new AppError('File content does not match an accepted receipt format', 400, 'INVALID_FILE_CONTENT');
  }

  const transaction = await prisma.transaction.findUnique({ where: { id: transactionId } });
  if (!transaction) throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  if (transaction.userId !== userId) throw new AppError('You do not have permission to access this transaction', 403, 'FORBIDDEN');
  if (transaction.status !== TransactionStatus.PENDING_PAYMENT && transaction.status !== TransactionStatus.REJECTED) {
    throw new AppError('Payment proof cannot be submitted for this transaction status', 409, 'INVALID_STATUS_TRANSITION');
  }

  const previousStatus = transaction.status;
  const now = new Date();
  const storageKey = `${randomUUID()}.${mimeType === 'application/pdf' ? 'pdf' : mimeType === 'image/jpeg' ? 'jpg' : mimeType === 'image/png' ? 'png' : 'webp'}`;
  await saveReceiptFile(storageKey, file.buffer, mimeType);
  try {
    const result = await prisma.$transaction(async (tx) => {
      const changed = await tx.transaction.updateMany({
        where: { id: transactionId, userId, status: previousStatus },
        data: {
          status: TransactionStatus.WAITING_VERIFICATION,
          paymentMethod: 'BANK_TRANSFER',
          paymentProof: storageKey,
          paymentProofMime: mimeType,
          paymentSubmittedAt: now,
          rejectionReason: null,
        },
      });
      if (changed.count !== 1) throw new AppError('Transaction changed while submitting payment proof', 409, 'PAYMENT_SUBMISSION_CONFLICT');
      const proof = await tx.paymentProof.create({
        data: {
          transactionId,
          storageKey,
          originalName: path.basename(file.originalname).slice(0, 255) || 'receipt',
          mimeType,
          size: file.size,
          submittedAt: now,
        },
      });
      await tx.paymentVerificationLog.create({
        data: {
          transactionId,
          previousStatus,
          newStatus: TransactionStatus.WAITING_VERIFICATION,
          action: previousStatus === TransactionStatus.REJECTED ? 'RESUBMITTED' : 'SUBMITTED',
          paymentProofId: proof.id,
        },
      });
      return proof;
    });
    return result;
  } catch (error) {
    await removeReceiptFile(storageKey);
    throw error;
  }
}

export async function getPaymentInstructions() {
  return {
    bankName: env.PAYMENT_BANK_NAME,
    accountHolder: env.PAYMENT_ACCOUNT_HOLDER,
    accountNumber: env.PAYMENT_ACCOUNT_NUMBER,
    instructions: env.PAYMENT_INSTRUCTIONS,
    demonstration: env.NODE_ENV !== 'production',
  };
}

export async function listPayments(query: { search?: string; eventId?: string; status?: TransactionStatus; page: number; limit: number }) {
  const where: Prisma.TransactionWhereInput = {
    ...(query.status ? { status: query.status } : { status: TransactionStatus.WAITING_VERIFICATION }),
    ...(query.eventId ? { eventId: query.eventId } : {}),
    ...(query.search ? { OR: [
      { transactionCode: { contains: query.search, mode: 'insensitive' } },
      { user: { email: { contains: query.search, mode: 'insensitive' } } },
      { event: { eventName: { contains: query.search, mode: 'insensitive' } } },
    ] } : {}),
  };
  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where, orderBy: { paymentSubmittedAt: 'asc' }, skip: (query.page - 1) * query.limit, take: query.limit,
      include: { event: true, user: { select: { id: true, name: true, email: true } }, paymentProofs: { orderBy: { submittedAt: 'desc' }, take: 1 } },
    }),
    prisma.transaction.count({ where }),
  ]);
  return { transactions, meta: { page: query.page, limit: query.limit, total, totalPages: Math.max(1, Math.ceil(total / query.limit)) } };
}

export async function getAdminPayment(transactionId: string) {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: {
      event: true, user: { select: { id: true, name: true, email: true } },
      paymentProofs: { orderBy: { submittedAt: 'desc' } },
      paymentVerificationLogs: { orderBy: { createdAt: 'asc' } },
    },
  });
  if (!transaction) throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  return transaction;
}

export async function readPaymentProof(proofId: string, userId: string, isAdmin: boolean) {
  const proof = await prisma.paymentProof.findUnique({ where: { id: proofId }, include: { transaction: { select: { userId: true } } } });
  if (!proof) throw new AppError('Payment evidence not found', 404, 'PROOF_NOT_FOUND');
  if (!isAdmin && proof.transaction.userId !== userId) throw new AppError('You do not have permission to access this evidence', 403, 'FORBIDDEN');
  const content = await loadReceiptFile(proof.storageKey);
  return { proof, content };
}

export async function verifyPayment(transactionId: string, administratorId: string, approve: boolean, reason?: string) {
  if (!approve && !reason?.trim()) throw new AppError('A rejection reason is required', 400, 'REJECTION_REASON_REQUIRED');
  return prisma.$transaction(async (tx) => {
    const current = await tx.transaction.findUnique({
      where: { id: transactionId },
      include: { paymentProofs: { orderBy: { submittedAt: 'desc' }, take: 1 } },
    });
    if (!current) throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
    if (approve && current.status === TransactionStatus.VERIFIED) {
      const existingTickets = await issueTicketsForVerifiedTransaction(tx, current);
      return { ...current, tickets: existingTickets };
    }
    if (current.status !== TransactionStatus.WAITING_VERIFICATION) throw new AppError('Transaction is no longer awaiting verification', 409, 'INVALID_STATUS_TRANSITION');
    const evidence = current.paymentProofs[0];
    if (approve && !evidence) throw new AppError('Payment evidence is required before approval', 400, 'PAYMENT_EVIDENCE_REQUIRED');
    const nextStatus = approve ? TransactionStatus.VERIFIED : TransactionStatus.REJECTED;
    const changed = await tx.transaction.updateMany({
      where: { id: transactionId, status: TransactionStatus.WAITING_VERIFICATION },
      data: {
        status: nextStatus,
        ...(approve ? { verifiedAt: new Date() } : { rejectionReason: reason!.trim() }),
      },
    });
    if (changed.count !== 1) throw new AppError('Transaction was already reviewed', 409, 'VERIFICATION_CONFLICT');
    await tx.paymentVerificationLog.create({
      data: {
        transactionId, previousStatus: current.status, newStatus: nextStatus,
        action: approve ? 'APPROVED' : 'REJECTED', administratorId,
        rejectionReason: approve ? null : reason!.trim(),
        paymentProofId: evidence?.id,
      },
    });
    if (approve) {
      await issueTicketsForVerifiedTransaction(tx, current);
    }
    return tx.transaction.findUnique({
      where: { id: transactionId },
      include: {
        tickets: {
          select: {
            id: true,
            transactionId: true,
            eventId: true,
            ticketCode: true,
            status: true,
            issuedAt: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
