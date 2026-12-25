import { z } from "zod";

export const createRoleRequestSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, "Nama organisasi minimal 2 karakter")
    .max(120, "Nama organisasi maksimal 120 karakter"),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan pengajuan minimal 10 karakter")
    .max(500, "Alasan pengajuan maksimal 500 karakter"),
});

export const reviewRoleRequestSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  adminNote: z.string().trim().max(300).optional(),
});
