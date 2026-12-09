import { NextFunction, Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service';
import { sendSuccess } from '../utils/apiResponse';

export async function healthCheck(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const status = await getHealthStatus();
    sendSuccess(res, status, 'StagePass API is healthy');
  } catch (error) {
    next(error);
  }
}
