import { Router } from 'express';
import adminRouter from './admin.routes';
import authRouter from './auth.routes';
import eventRouter from './event.routes';
import healthRouter from './health.routes';
import ticketRouter from './ticket.routes';
import transactionRouter from './transaction.routes';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/events', eventRouter);
apiRouter.use('/transactions', transactionRouter);
apiRouter.use('/tickets', ticketRouter);
apiRouter.use('/admin', adminRouter);

export default apiRouter;
