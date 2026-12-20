import { pgPool } from "../../config/db.js";
import type { UserRole } from "../../middlewares/auth.js";

export interface PublicUserRow {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: Date;
}

export interface UserWithPasswordRow extends PublicUserRow {
  password_hash: string;
}

export async function findUserByEmail(email: string): Promise<UserWithPasswordRow | null> {
  const result = await pgPool.query<UserWithPasswordRow>(
    `SELECT id, full_name, email, role, password_hash, created_at
     FROM users
     WHERE email = $1
     LIMIT 1`,
    [email],
  );
  return result.rows[0] ?? null;
}

export async function findUserById(id: string): Promise<PublicUserRow | null> {
  const result = await pgPool.query<PublicUserRow>(
    `SELECT id, full_name, email, role, created_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function createUser(input: {
  fullName: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
}): Promise<PublicUserRow> {
  const result = await pgPool.query<PublicUserRow>(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, full_name, email, role, created_at`,
    [input.fullName, input.email, input.passwordHash, input.role ?? "attendee"],
  );
  const user = result.rows[0];
  if (!user) {
    throw new Error("Failed to insert user");
  }
  return user;
}
