import { NextFunction, Request, Response } from 'express';
import { getCurrentUser, loginUser, registerUser } from '../services/auth.service';
import { AppError } from '../utils/apiError';
import { sendSuccess } from '../utils/apiResponse';
import { clearAuthCookie, setAuthCookie } from '../utils/cookies';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.body as RegisterInput;
    const { user, token } = await registerUser(input);

    setAuthCookie(res, token);
    sendSuccess(res, { user }, 'Account registered successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.body as LoginInput;
    const { user, token } = await loginUser(input);

    setAuthCookie(res, token);
    sendSuccess(res, { user }, 'Logged in successfully');
  } catch (error) {
    next(error);
  }
}

export function logout(_req: Request, res: Response): void {
  clearAuthCookie(res);
  sendSuccess(res, { loggedOut: true }, 'Logged out successfully');
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const user = await getCurrentUser(req.user.id);
    sendSuccess(res, { user }, 'Authenticated user retrieved');
  } catch (error) {
    next(error);
  }
}
