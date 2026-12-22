import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import type { AuthPayload } from "../../middlewares/auth.js";
import { AppError } from "../../utils/app-error.js";
import {
  createUser,
  findUserByEmail,
  findUserById,
  type PublicUserRow,
} from "./auth.repository.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";

const SALT_ROUNDS = 10;

function signAccessToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as NonNullable<jwt.SignOptions["expiresIn"]>,
  });
}

function toPublicUser(row: PublicUserRow) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  };
}

export async function registerUser(input: RegisterInput) {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new AppError("Email sudah terdaftar. Silakan masuk dengan akun Anda.", 409);
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const created = await createUser({
    fullName: input.fullName,
    email: input.email,
    passwordHash,
    role: "attendee",
  });

  const accessToken = signAccessToken({
    sub: created.id,
    email: created.email,
    role: created.role,
  });

  return {
    user: toPublicUser(created),
    accessToken,
  };
}

export async function loginUser(input: LoginInput) {
  const user = await findUserByEmail(input.email);
  if (!user) {
    throw new AppError("Akun belum terdaftar. Silakan daftar terlebih dahulu.", 404);
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.password_hash);
  if (!isPasswordValid) {
    throw new AppError("Email atau password salah.", 401);
  }

  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    user: toPublicUser(user),
    accessToken,
  };
}

export async function getCurrentUser(userId: string) {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError("User tidak ditemukan", 404);
  }
  return toPublicUser(user);
}
