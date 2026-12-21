import { z } from "zod";

export const bookingIdParamSchema = z.object({
  id: z.string().uuid("ID booking harus berupa UUID yang valid"),
});

export const createBookingSchema = z.object({
  ticketTypeId: z.string().uuid("ticketTypeId harus berupa UUID yang valid"),
  quantity: z
    .number()
    .int("Quantity harus berupa bilangan bulat")
    .min(1, "Minimal memesan 1 tiket")
    .max(10, "Maksimal memesan 10 tiket per transaksi"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
