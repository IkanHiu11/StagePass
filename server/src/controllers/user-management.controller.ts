import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/apiError';
import { sendSuccess } from '../utils/apiResponse';
import {
  deleteManagedUser,
  getManagedUser,
  listUsers,
  updateManagedUser,
} from '../services/user-management.service';
import { ListUsersQuery, UpdateUserInput } from '../validators/user-management.validator';

export async function listUsersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { users, meta } = await listUsers(req.query as unknown as ListUsersQuery);
    sendSuccess(res, { users }, 'Users retrieved successfully', 200, meta);
  } catch (error) {
    next(error);
  }
}

export async function getUserHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await getManagedUser(req.params.id);
    sendSuccess(res, { user }, 'User details retrieved successfully');
  } catch (error) {
    next(error);
  }
}

export async function updateUserHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await updateManagedUser(req.params.id, req.body as UpdateUserInput);
    sendSuccess(res, { user }, 'User updated successfully');
  } catch (error) {
    next(error);
  }
}

export async function deleteUserHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    const result = await deleteManagedUser(req.params.id, req.user.id);
    sendSuccess(res, result, 'User deleted successfully');
  } catch (error) {
    next(error);
  }
}
