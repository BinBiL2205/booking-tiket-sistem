import type { Request, Response } from "express";
import { AppError } from "../../utils/app-error.js";
import { bookingIdParamSchema } from "../bookings/bookings.schema.js";
import { midtransWebhookSchema } from "./payments.schema.js";
import { createPaymentCheckout, handleMidtransWebhook } from "./payments.service.js";

export async function checkoutPaymentController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const { id } = bookingIdParamSchema.parse(req.params);
  const payment = await createPaymentCheckout(req.user, id);
  res.status(200).json({ payment });
}

export async function midtransWebhookController(req: Request, res: Response): Promise<void> {
  const payload = midtransWebhookSchema.parse(req.body);
  const result = await handleMidtransWebhook(payload);
  res.status(200).json({
    received: true,
    duplicate: result.duplicate,
    bookingStatus: result.bookingStatus ?? null,
  });
}
