import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { allowedClientOrigins, env } from './config/env';
import { verifyCsrfOrigin } from './middleware/csrf.middleware';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import apiRouter from './routes';

export const app = express();

app.set('trust proxy', env.TRUST_PROXY);
app.use(helmet());
app.use(
  cors({
    origin: allowedClientOrigins,
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(verifyCsrfOrigin);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);
