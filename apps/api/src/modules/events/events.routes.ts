import { Router } from "express";
import { requireAuth, requireRole } from "../../middlewares/auth.js";
import {
  createEventController,
  createTicketTypeController,
  deleteEventController,
  getEventController,
  listEventsController,
  updateEventController,
} from "./events.controller.js";

export const eventsRouter = Router();

// Public catalog
eventsRouter.get("/", listEventsController);
eventsRouter.get("/:id", getEventController);

// Protected management (organizer own-only / admin all)
eventsRouter.post("/", requireAuth, requireRole("organizer", "admin"), createEventController);
eventsRouter.patch("/:id", requireAuth, requireRole("organizer", "admin"), updateEventController);
eventsRouter.delete("/:id", requireAuth, requireRole("organizer", "admin"), deleteEventController);
eventsRouter.post(
  "/:id/ticket-types",
  requireAuth,
  requireRole("organizer", "admin"),
  createTicketTypeController,
);
