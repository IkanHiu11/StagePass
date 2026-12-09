import { Role } from '@prisma/client';
import { Router } from 'express';
import {
  createEventHandler,
  deleteEventHandler,
  getEventByIdHandler,
  listEventsHandler,
  updateEventHandler,
  updateEventStatusHandler,
} from '../controllers/event.controller';
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import {
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  updateEventSchema,
  updateEventStatusSchema,
} from '../validators/event.validator';

const eventRouter = Router();

// Public / User endpoints
eventRouter.get(
  '/',
  optionalAuthenticate,
  validateRequest({ query: listEventsQuerySchema }),
  listEventsHandler,
);
eventRouter.get(
  '/:id',
  optionalAuthenticate,
  validateRequest({ params: eventIdParamSchema }),
  getEventByIdHandler,
);

// Admin-only endpoints
eventRouter.post(
  '/',
  authenticate,
  requireRole(Role.ADMIN),
  validateRequest({ body: createEventSchema }),
  createEventHandler,
);
eventRouter.put(
  '/:id',
  authenticate,
  requireRole(Role.ADMIN),
  validateRequest({ params: eventIdParamSchema, body: updateEventSchema }),
  updateEventHandler,
);
eventRouter.patch(
  '/:id/status',
  authenticate,
  requireRole(Role.ADMIN),
  validateRequest({ params: eventIdParamSchema, body: updateEventStatusSchema }),
  updateEventStatusHandler,
);
eventRouter.delete(
  '/:id',
  authenticate,
  requireRole(Role.ADMIN),
  validateRequest({ params: eventIdParamSchema }),
  deleteEventHandler,
);

export default eventRouter;
