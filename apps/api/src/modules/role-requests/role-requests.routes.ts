import { Router, type NextFunction, type Request, type Response } from "express";
import { pgPool } from "../../config/db.js";
import { requireAuth, requireRole } from "../../middlewares/auth.js";
import { AppError } from "../../utils/app-error.js";
import { createRoleRequestSchema, reviewRoleRequestSchema } from "./role-requests.schema.js";

export const roleRequestsRouter = Router();

interface RoleRequestRow {
  id: string;
  user_id: string;
  full_name?: string;
  email?: string;
  requested_role: "organizer";
  organization_name: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapRoleRequest(row: RoleRequestRow) {
  return {
    id: row.id,
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    requestedRole: row.requested_role,
    organizationName: row.organization_name,
    reason: row.reason,
    status: row.status,
    adminNote: row.admin_note,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Attendee: submit request to become organizer
roleRequestsRouter.post(
  "/",
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.sub;
      const role = req.user!.role;

      if (role !== "attendee") {
        throw new AppError("Akun Anda sudah memiliki akses organizer atau admin.", 400);
      }

      const input = createRoleRequestSchema.parse(req.body);

      const existing = await pgPool.query<{ id: string }>(
        `SELECT id FROM role_upgrade_requests WHERE user_id = $1 AND status = 'pending' LIMIT 1`,
        [userId],
      );
      if (existing.rows.length > 0) {
        throw new AppError("Anda sudah memiliki pengajuan yang sedang ditinjau.", 409);
      }

      const inserted = await pgPool.query<RoleRequestRow>(
        `INSERT INTO role_upgrade_requests (user_id, requested_role, organization_name, reason)
         VALUES ($1, 'organizer', $2, $3)
         RETURNING id, user_id, requested_role, organization_name, reason, status,
                   admin_note, reviewed_by, reviewed_at, created_at, updated_at`,
        [userId, input.organizationName, input.reason],
      );

      res.status(201).json({ request: mapRoleRequest(inserted.rows[0]!) });
    } catch (err) {
      next(err);
    }
  },
);

// Current user: get latest role upgrade request
roleRequestsRouter.get(
  "/me",
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.sub;
      const result = await pgPool.query<RoleRequestRow>(
        `SELECT id, user_id, requested_role, organization_name, reason, status,
                admin_note, reviewed_by, reviewed_at, created_at, updated_at
         FROM role_upgrade_requests
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 1`,
        [userId],
      );

      res.status(200).json({
        request: result.rows[0] ? mapRoleRequest(result.rows[0]) : null,
      });
    } catch (err) {
      next(err);
    }
  },
);

// Admin: list all role upgrade requests
roleRequestsRouter.get(
  "/",
  requireAuth,
  requireRole("admin"),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await pgPool.query<RoleRequestRow>(
        `SELECT r.id, r.user_id, u.full_name, u.email, r.requested_role,
                r.organization_name, r.reason, r.status, r.admin_note,
                r.reviewed_by, r.reviewed_at, r.created_at, r.updated_at
         FROM role_upgrade_requests r
         JOIN users u ON u.id = r.user_id
         ORDER BY
           CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END,
           r.created_at DESC`,
      );

      res.status(200).json({ requests: result.rows.map(mapRoleRequest) });
    } catch (err) {
      next(err);
    }
  },
);

// Admin: approve or reject a role upgrade request
roleRequestsRouter.patch(
  "/:id/review",
  requireAuth,
  requireRole("admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    const client = await pgPool.connect();
    try {
      const requestId = req.params.id;
      const adminId = req.user!.sub;
      const input = reviewRoleRequestSchema.parse(req.body);

      await client.query("BEGIN");

      const currentRes = await client.query<RoleRequestRow>(
        `SELECT id, user_id, requested_role, organization_name, reason, status,
                admin_note, reviewed_by, reviewed_at, created_at, updated_at
         FROM role_upgrade_requests
         WHERE id = $1
         FOR UPDATE`,
        [requestId],
      );

      const current = currentRes.rows[0];
      if (!current) {
        throw new AppError("Pengajuan tidak ditemukan.", 404);
      }
      if (current.status !== "pending") {
        throw new AppError("Pengajuan ini sudah diproses sebelumnya.", 409);
      }

      const updatedRes = await client.query<RoleRequestRow>(
        `UPDATE role_upgrade_requests
         SET status = $1,
             admin_note = $2,
             reviewed_by = $3,
             reviewed_at = NOW(),
             updated_at = NOW()
         WHERE id = $4
         RETURNING id, user_id, requested_role, organization_name, reason, status,
                   admin_note, reviewed_by, reviewed_at, created_at, updated_at`,
        [input.status, input.adminNote ?? null, adminId, requestId],
      );

      if (input.status === "approved") {
        await client.query(
          `UPDATE users SET role = 'organizer' WHERE id = $1`,
          [current.user_id],
        );
      }

      await client.query("COMMIT");

      res.status(200).json({ request: mapRoleRequest(updatedRes.rows[0]!) });
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      next(err);
    } finally {
      client.release();
    }
  },
);
