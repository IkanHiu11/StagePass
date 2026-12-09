import { Router } from 'express';
import {
  cancelUserTransactionHandler,
  createBookingHandler,
  getUserTransactionByIdHandler,
  listUserTransactionsHandler,
} from '../controllers/transaction.controller';
import { instructionsHandler, paymentProofHandler, submitProofHandler, uploadErrorHandler } from '../controllers/payment.controller';
import { authenticate } from '../middleware/auth.middleware';
import { paymentUpload } from '../middleware/paymentUpload.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import {
  createBookingSchema,
  listTransactionsQuerySchema,
  transactionIdParamSchema,
} from '../validators/transaction.validator';

const transactionRouter = Router();

transactionRouter.use(authenticate);
transactionRouter.get('/payment-instructions', instructionsHandler);
transactionRouter.get('/payment-proofs/:proofId', paymentProofHandler);
transactionRouter.post('/:id/payment-proof', paymentUpload, uploadErrorHandler, submitProofHandler);

transactionRouter.post(
  '/',
  validateRequest({ body: createBookingSchema }),
  createBookingHandler,
);
transactionRouter.get(
  '/',
  validateRequest({ query: listTransactionsQuerySchema }),
  listUserTransactionsHandler,
);
transactionRouter.get(
  '/:id',
  validateRequest({ params: transactionIdParamSchema }),
  getUserTransactionByIdHandler,
);
transactionRouter.patch(
  '/:id/cancel',
  validateRequest({ params: transactionIdParamSchema }),
  cancelUserTransactionHandler,
);

export default transactionRouter;
