import fs from "node:fs";
import type { Request, Response } from "express";
import { AppError } from "../../utils/app-error.js";
import {
  bookingIdParamSchema,
  createBookingSchema,
  ticketDownloadQuerySchema,
} from "./bookings.schema.js";
import {
  cancelBooking,
  checkoutBooking,
  getMyBookings,
  getSignedTicketUrl,
  getVerifiedTicketFile,
} from "./bookings.service.js";

export async function createBookingController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const input = createBookingSchema.parse(req.body);
  const booking = await checkoutBooking(req.user, input);
  res.status(201).json({ booking });
}

export async function getMyBookingsController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const bookings = await getMyBookings(req.user.sub);
  res.status(200).json({ bookings });
}

export async function cancelBookingController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const { id } = bookingIdParamSchema.parse(req.params);
  const booking = await cancelBooking(req.user, id);
  res.status(200).json({ booking });
}

export async function getTicketUrlController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Unauthorized", 401);
  }
  const { id } = bookingIdParamSchema.parse(req.params);
  const result = await getSignedTicketUrl(req.user, id);
  res.status(200).json(result);
}

export async function downloadTicketController(req: Request, res: Response): Promise<void> {
  const { id } = bookingIdParamSchema.parse(req.params);
  const { exp, sig } = ticketDownloadQuerySchema.parse(req.query);
  const { filePath, fileName } = await getVerifiedTicketFile(id, exp, sig);

  if (!fs.existsSync(filePath)) {
    throw new AppError("File e-tiket tidak ditemukan di penyimpanan", 404);
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  fs.createReadStream(filePath).pipe(res);
}
