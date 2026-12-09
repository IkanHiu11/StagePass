import { NextFunction, Request, Response } from 'express';
import {
  cancelUserTransaction,
  createBooking,
  getAdminTransactionById,
  getUserTransactionById,
  listAdminTransactions,
  listUserTransactions,
} from '../services/transaction.service';
import { AppError } from '../utils/apiError';
import { sendSuccess } from '../utils/apiResponse';
import {
  CreateBookingInput,
  ListTransactionsQuery,
} from '../validators/transaction.validator';

export async function createBookingHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const idempotencyKey = req.get('idempotency-key')?.trim() || undefined;
    const { transaction, idempotentReplay } = await createBooking(
      req.user.id,
      req.body as CreateBookingInput,
      idempotencyKey,
    );

    sendSuccess(
      res,
      { transaction },
      idempotentReplay ? 'Existing booking returned' : 'Booking created successfully',
      idempotentReplay ? 200 : 201,
    );
  } catch (error) {
    next(error);
  }
}

export async function listUserTransactionsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const query = req.query as unknown as ListTransactionsQuery;
    const { transactions, meta } = await listUserTransactions(req.user.id, query);
    sendSuccess(res, { transactions }, 'Transactions retrieved successfully', 200, meta);
  } catch (error) {
    next(error);
  }
}

export async function getUserTransactionByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const transaction = await getUserTransactionById(req.params.id, req.user.id);
    sendSuccess(res, { transaction }, 'Transaction retrieved successfully');
  } catch (error) {
    next(error);
  }
}

export async function cancelUserTransactionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const transaction = await cancelUserTransaction(req.params.id, req.user.id);
    sendSuccess(res, { transaction }, 'Booking cancelled successfully');
  } catch (error) {
    next(error);
  }
}

export async function listAdminTransactionsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as ListTransactionsQuery;
    const { transactions, meta } = await listAdminTransactions(query);
    sendSuccess(res, { transactions }, 'Admin transactions retrieved successfully', 200, meta);
  } catch (error) {
    next(error);
  }
}

export async function getAdminTransactionByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const transaction = await getAdminTransactionById(req.params.id);
    sendSuccess(res, { transaction }, 'Admin transaction retrieved successfully');
  } catch (error) {
    next(error);
  }
}
