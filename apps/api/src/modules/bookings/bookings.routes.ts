import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.js";
import {
  cancelBookingController,
  createBookingController,
  downloadTicketController,
  getMyBookingsController,
  getTicketUrlController,
} from "./bookings.controller.js";

export const bookingsRouter = Router();

bookingsRouter.post("/", requireAuth, createBookingController);
bookingsRouter.get("/me", requireAuth, getMyBookingsController);
bookingsRouter.post("/:id/cancel", requireAuth, cancelBookingController);
bookingsRouter.get("/:id/ticket-url", requireAuth, getTicketUrlController);
bookingsRouter.get("/:id/ticket", downloadTicketController);
