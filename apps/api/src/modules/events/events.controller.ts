import type { Request, Response } from "express";
import { AppError } from "../../utils/app-error.js";
import {
  createEventSchema,
  createTicketTypeSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from "./events.schema.js";
import {
  createEvent,
  createTicketType,
  deleteEvent,
  getEventAttendees,
  getEventDetail,
  getManagedEvents,
  getPublishedEvents,
  updateEvent,
} from "./events.service.js";

export async function listEventsController(req: Request, res: Response): Promise<void> {
  const query = listEventsQuerySchema.parse(req.query);
  const result = await getPublishedEvents(query);
  res.status(200).json(result);
}

export async function getEventController(req: Request, res: Response): Promise<void> {
  const { id } = eventIdParamSchema.parse(req.params);
  const event = await getEventDetail(id);
  res.status(200).json({ event });
}

export async function createEventController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const input = createEventSchema.parse(req.body);
  const event = await createEvent(req.user, input);
  res.status(201).json({ event });
}

export async function updateEventController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const { id } = eventIdParamSchema.parse(req.params);
  const input = updateEventSchema.parse(req.body);
  const event = await updateEvent(req.user, id, input);
  res.status(200).json({ event });
}

export async function deleteEventController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const { id } = eventIdParamSchema.parse(req.params);
  await deleteEvent(req.user, id);
  res.status(204).send();
}

export async function createTicketTypeController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const { id } = eventIdParamSchema.parse(req.params);
  const input = createTicketTypeSchema.parse(req.body);
  const ticketType = await createTicketType(req.user, id, input);
  res.status(201).json({ ticketType });
}

export async function listManagedEventsController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const events = await getManagedEvents(req.user);
  res.status(200).json({ events });
}

export async function getEventAttendeesController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const { id } = eventIdParamSchema.parse(req.params);
  const attendees = await getEventAttendees(req.user, id);
  res.status(200).json({ attendees });
}
