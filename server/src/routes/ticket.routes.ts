import { Router } from 'express';
import {
  downloadUserTicketHandler,
  getUserTicketByIdHandler,
  getUserTicketQrHandler,
  listUserTicketsHandler,
} from '../controllers/ticket.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { listTicketsQuerySchema, ticketIdParamSchema } from '../validators/ticket.validator';

const ticketRouter = Router();

ticketRouter.use(authenticate);

ticketRouter.get('/', validateRequest({ query: listTicketsQuerySchema }), listUserTicketsHandler);
ticketRouter.get('/:id', validateRequest({ params: ticketIdParamSchema }), getUserTicketByIdHandler);
ticketRouter.get('/:id/qr', validateRequest({ params: ticketIdParamSchema }), getUserTicketQrHandler);
ticketRouter.get(
  '/:id/download',
  validateRequest({ params: ticketIdParamSchema }),
  downloadUserTicketHandler,
);

export default ticketRouter;
