import { Role } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import {
  createEvent,
  deleteEvent,
  getEventById,
  listEvents,
  updateEvent,
  updateEventStatus,
} from '../services/event.service';
import { sendSuccess } from '../utils/apiResponse';
import {
  CreateEventInput,
  ListEventsQuery,
  UpdateEventInput,
  UpdateEventStatusInput,
} from '../validators/event.validator';

export async function listEventsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const isAdmin = req.user?.role === Role.ADMIN;
    const query = req.query as unknown as ListEventsQuery;
    const { events, meta } = await listEvents(query, isAdmin);
    sendSuccess(res, { events }, 'Events retrieved successfully', 200, meta);
  } catch (error) {
    next(error);
  }
}

export async function getEventByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const isAdmin = req.user?.role === Role.ADMIN;
    const event = await getEventById(req.params.id, isAdmin);
    sendSuccess(res, { event }, 'Event retrieved successfully');
  } catch (error) {
    next(error);
  }
}

export async function createEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const event = await createEvent(req.body as CreateEventInput);
    sendSuccess(res, { event }, 'Event created successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function updateEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const event = await updateEvent(req.params.id, req.body as UpdateEventInput);
    sendSuccess(res, { event }, 'Event updated successfully');
  } catch (error) {
    next(error);
  }
}

export async function updateEventStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { status } = req.body as UpdateEventStatusInput;
    const event = await updateEventStatus(req.params.id, status);
    sendSuccess(res, { event }, 'Event status updated successfully');
  } catch (error) {
    next(error);
  }
}

export async function deleteEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await deleteEvent(req.params.id);
    sendSuccess(res, result, 'Event deleted successfully');
  } catch (error) {
    next(error);
  }
}
