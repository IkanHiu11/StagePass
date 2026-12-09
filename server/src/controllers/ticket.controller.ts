import { Role } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import {
  buildDownloadableTicketHtml,
  getAdminTicketById,
  getUserTicketById,
  getUserTicketQr,
  listAdminTickets,
  listUserTickets,
  verifyAndCheckInTicket,
} from '../services/ticket.service';
import { AppError } from '../utils/apiError';
import { sendSuccess } from '../utils/apiResponse';
import { ListTicketsQuery, VerifyTicketQrInput } from '../validators/ticket.validator';

export async function listUserTicketsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const query = req.query as unknown as ListTicketsQuery;
    const { tickets, meta } = await listUserTickets(req.user.id, query);
    sendSuccess(res, { tickets }, 'Tickets retrieved successfully', 200, meta);
  } catch (error) {
    next(error);
  }
}

export async function getUserTicketByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const isAdmin = req.user.role === Role.ADMIN;
    const ticket = await getUserTicketById(req.params.id, req.user.id, isAdmin);
    sendSuccess(res, { ticket }, 'Ticket retrieved successfully');
  } catch (error) {
    next(error);
  }
}

export async function getUserTicketQrHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const isAdmin = req.user.role === Role.ADMIN;
    const qrData = await getUserTicketQr(req.params.id, req.user.id, isAdmin);
    sendSuccess(res, qrData, 'Ticket QR code retrieved successfully');
  } catch (error) {
    next(error);
  }
}

export async function downloadUserTicketHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const isAdmin = req.user.role === Role.ADMIN;
    const { filename, html } = await buildDownloadableTicketHtml(
      req.params.id,
      req.user.id,
      isAdmin,
    );

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(html);
  } catch (error) {
    next(error);
  }
}

export async function verifyAndCheckInTicketHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const { token } = req.body as VerifyTicketQrInput;
    const ticket = await verifyAndCheckInTicket(token, req.user.id);
    sendSuccess(res, { ticket }, 'Ticket verified and checked in successfully');
  } catch (error) {
    next(error);
  }
}

export async function listAdminTicketsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as ListTicketsQuery;
    const { tickets, meta } = await listAdminTickets(query);
    sendSuccess(res, { tickets }, 'Admin tickets retrieved successfully', 200, meta);
  } catch (error) {
    next(error);
  }
}

export async function getAdminTicketByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ticket = await getAdminTicketById(req.params.id);
    sendSuccess(res, { ticket }, 'Admin ticket retrieved successfully');
  } catch (error) {
    next(error);
  }
}
