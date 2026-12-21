import { z } from "zod";

export const midtransWebhookSchema = z.object({
  order_id: z.string().min(1).max(64),
  status_code: z.string().min(1).max(16),
  gross_amount: z.string().min(1).max(32),
  signature_key: z.string().min(1).max(256),
  transaction_status: z.string().min(1).max(64),
  fraud_status: z.string().max(32).optional(),
  transaction_id: z.string().max(128).optional(),
});

export type MidtransWebhookPayload = z.infer<typeof midtransWebhookSchema>;
