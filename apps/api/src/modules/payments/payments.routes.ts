import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.js";
import {
  checkoutPaymentController,
  midtransWebhookController,
} from "./payments.controller.js";

export const paymentsRouter = Router();

paymentsRouter.post("/bookings/:id/checkout", requireAuth, checkoutPaymentController);
paymentsRouter.post("/webhook", midtransWebhookController);
