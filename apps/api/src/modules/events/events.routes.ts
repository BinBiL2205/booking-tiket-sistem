import { Router } from "express";
import { requireAuth, requireRole } from "../../middlewares/auth.js";
import {
  createEventController,
  createTicketTypeController,
  deleteEventController,
  getEventAttendeesController,
  getEventController,
  listEventsController,
  listManagedEventsController,
  updateEventController,
} from "./events.controller.js";

export const eventsRouter = Router();

// Protected management list (must be declared before /:id)
eventsRouter.get(
  "/manage/mine",
  requireAuth,
  requireRole("organizer", "admin"),
  listManagedEventsController,
);

// Public catalog
eventsRouter.get("/", listEventsController);
eventsRouter.get("/:id", getEventController);

// Protected management (organizer own-only / admin all)
eventsRouter.get(
  "/:id/attendees",
  requireAuth,
  requireRole("organizer", "admin"),
  getEventAttendeesController,
);
eventsRouter.post("/", requireAuth, requireRole("organizer", "admin"), createEventController);
eventsRouter.patch("/:id", requireAuth, requireRole("organizer", "admin"), updateEventController);
eventsRouter.delete("/:id", requireAuth, requireRole("organizer", "admin"), deleteEventController);
eventsRouter.post(
  "/:id/ticket-types",
  requireAuth,
  requireRole("organizer", "admin"),
  createTicketTypeController,
);
