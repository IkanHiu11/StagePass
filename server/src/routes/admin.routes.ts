import { Role, TransactionStatus } from '@prisma/client';
import { Request, Response, Router } from 'express';
import {
  getAdminTransactionByIdHandler,
  listAdminTransactionsHandler,
} from '../controllers/transaction.controller';
import { getAdminPaymentHandler, listPaymentsHandler, verifyPaymentHandler } from '../controllers/payment.controller';
import {
  getAdminTicketByIdHandler,
  listAdminTicketsHandler,
  verifyAndCheckInTicketHandler,
} from '../controllers/ticket.controller';
import {
  deleteUserHandler,
  getUserHandler,
  listUsersHandler,
  updateUserHandler,
} from '../controllers/user-management.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { checkInRateLimiter } from '../middleware/rateLimit.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { sendSuccess } from '../utils/apiResponse';
import { z } from 'zod';
import {
  listTicketsQuerySchema,
  ticketIdParamSchema,
  verifyTicketQrSchema,
} from '../validators/ticket.validator';
import {
  listTransactionsQuerySchema,
  transactionIdParamSchema,
} from '../validators/transaction.validator';
import {
  listUsersQuerySchema,
  updateUserSchema,
  userIdParamSchema,
} from '../validators/user-management.validator';

const adminRouter = Router();

adminRouter.use(authenticate, requireRole(Role.ADMIN));
const paymentQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  eventId: z.string().uuid().optional(),
  status: z.nativeEnum(TransactionStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
const paymentIdSchema = z.object({ transactionId: z.string().uuid() });
const rejectSchema = z.object({ reason: z.string().trim().min(1).max(2000) });

adminRouter.get('/status', (req: Request, res: Response) => {
  sendSuccess(
    res,
    {
      authorized: true,
      role: req.user?.role,
      userId: req.user?.id,
    },
    'Admin access verified',
  );
});

adminRouter.get('/users', validateRequest({ query: listUsersQuerySchema }), listUsersHandler);
adminRouter.get('/users/:id', validateRequest({ params: userIdParamSchema }), getUserHandler);
adminRouter.patch(
  '/users/:id',
  validateRequest({ params: userIdParamSchema, body: updateUserSchema }),
  updateUserHandler,
);
adminRouter.delete('/users/:id', validateRequest({ params: userIdParamSchema }), deleteUserHandler);

adminRouter.get('/payments', validateRequest({ query: paymentQuerySchema }), listPaymentsHandler);
adminRouter.get('/payments/:transactionId', validateRequest({ params: paymentIdSchema }), getAdminPaymentHandler);
adminRouter.patch('/payments/:transactionId/verify', validateRequest({ params: paymentIdSchema }), verifyPaymentHandler);
adminRouter.patch('/payments/:transactionId/reject', validateRequest({ params: paymentIdSchema, body: rejectSchema }), verifyPaymentHandler);

adminRouter.get(
  '/transactions',
  validateRequest({ query: listTransactionsQuerySchema }),
  listAdminTransactionsHandler,
);

adminRouter.get(
  '/transactions/:id',
  validateRequest({ params: transactionIdParamSchema }),
  getAdminTransactionByIdHandler,
);

adminRouter.post(
  '/tickets/verify',
  checkInRateLimiter,
  validateRequest({ body: verifyTicketQrSchema }),
  verifyAndCheckInTicketHandler,
);

adminRouter.get(
  '/tickets',
  validateRequest({ query: listTicketsQuerySchema }),
  listAdminTicketsHandler,
);

adminRouter.get(
  '/tickets/:id',
  validateRequest({ params: ticketIdParamSchema }),
  getAdminTicketByIdHandler,
);

export default adminRouter;
