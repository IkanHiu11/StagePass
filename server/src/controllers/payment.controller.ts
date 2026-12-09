import { NextFunction, Request, Response } from 'express';
import { Role } from '@prisma/client';
import { env } from '../config/env';
import { AppError } from '../utils/apiError';
import { sendSuccess } from '../utils/apiResponse';
import { getAdminPayment, getPaymentInstructions, listPayments, readPaymentProof, submitPaymentProof, verifyPayment } from '../services/payment.service';

export async function instructionsHandler(_req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, { paymentInstructions: await getPaymentInstructions() }, 'Payment instructions retrieved'); } catch (error) { next(error); }
}

export async function submitProofHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    if (!req.file) throw new AppError('A payment receipt file is required', 400, 'RECEIPT_REQUIRED');
    const paymentProof = await submitPaymentProof(req.params.id, req.user.id, req.file);
    sendSuccess(res, { paymentProof }, 'Payment proof submitted and is awaiting verification', 201);
  } catch (error) { next(error); }
}

export async function paymentProofHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    const { proof, content } = await readPaymentProof(req.params.proofId, req.user.id, req.user.role === Role.ADMIN);
    res.setHeader('Content-Type', proof.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${proof.id}.${proof.mimeType === 'application/pdf' ? 'pdf' : proof.mimeType === 'image/jpeg' ? 'jpg' : proof.mimeType === 'image/png' ? 'png' : 'webp'}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(content);
  } catch (error) { next(error); }
}

export async function listPaymentsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await listPayments(req.query as never);
    sendSuccess(res, { transactions: result.transactions }, 'Payments retrieved', 200, result.meta);
  } catch (error) { next(error); }
}

export async function getAdminPaymentHandler(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, { transaction: await getAdminPayment(req.params.transactionId) }, 'Payment details retrieved'); } catch (error) { next(error); }
}

export async function verifyPaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user || req.user.role !== Role.ADMIN) throw new AppError('Administrator access required', 403, 'FORBIDDEN');
    const transaction = await verifyPayment(req.params.transactionId, req.user.id, req.path.endsWith('/verify'), req.body?.reason);
    sendSuccess(res, { transaction }, req.path.endsWith('/verify') ? 'Payment approved' : 'Payment rejected');
  } catch (error) { next(error); }
}

export function uploadErrorHandler(error: unknown, _req: Request, _res: Response, next: NextFunction) {
  if (error instanceof AppError) { next(error); return; }
  if (error && typeof error === 'object' && 'code' in error && error.code === 'LIMIT_FILE_SIZE') {
    next(new AppError(`Receipt must be no larger than ${env.MAX_UPLOAD_SIZE_MB} MB`, 413, 'FILE_TOO_LARGE'));
    return;
  }
  next(error);
}
