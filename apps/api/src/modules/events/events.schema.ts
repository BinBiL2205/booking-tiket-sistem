import { z } from "zod";

export const eventIdParamSchema = z.object({
  id: z.string().uuid("ID event harus berupa UUID yang valid"),
});

export const createEventSchema = z
  .object({
    title: z.string().trim().min(3, "Judul minimal 3 karakter").max(180),
    description: z.string().trim().min(10, "Deskripsi minimal 10 karakter"),
    venue: z.string().trim().min(3, "Venue minimal 3 karakter").max(255),
    startsAt: z.string().datetime({ offset: true }),
    endsAt: z.string().datetime({ offset: true }),
    status: z.enum(["draft", "published", "cancelled"]).default("draft"),
  })
  .refine((data) => new Date(data.endsAt) > new Date(data.startsAt), {
    message: "endsAt harus lebih besar dari startsAt",
    path: ["endsAt"],
  });

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(3).max(180).optional(),
    description: z.string().trim().min(10).optional(),
    venue: z.string().trim().min(3).max(255).optional(),
    startsAt: z.string().datetime({ offset: true }).optional(),
    endsAt: z.string().datetime({ offset: true }).optional(),
    status: z.enum(["draft", "published", "cancelled", "archived"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diubah",
  });

export const createTicketTypeSchema = z.object({
  name: z.string().trim().min(2, "Nama tiket minimal 2 karakter").max(100),
  priceIdr: z.number().int().min(0, "Harga tidak boleh negatif"),
  totalQuota: z.number().int().positive("Kuota total harus lebih dari 0"),
});

export const listEventsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  sort: z.enum(["starts_at_asc", "starts_at_desc", "created_at_desc"]).default("starts_at_asc"),
});

export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type CreateTicketTypeInput = z.infer<typeof createTicketTypeSchema>;
