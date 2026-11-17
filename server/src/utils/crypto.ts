import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { env } from '../config/env';

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export interface AccessPayload {
  sub: string;
  role: Role;
  collegeId: string | null;
}

export const signAccessToken = (p: AccessPayload) =>
  jwt.sign(p, env.JWT_ACCESS_SECRET, { expiresIn: `${env.ACCESS_TOKEN_TTL_MIN}m` });

export const verifyAccessToken = (t: string) => jwt.verify(t, env.JWT_ACCESS_SECRET) as AccessPayload & jwt.JwtPayload;

// Refresh tokens are opaque random strings; only their SHA-256 hash is stored.
export const newRefreshToken = () => crypto.randomBytes(48).toString('hex');
export const hashToken = (t: string) => crypto.createHash('sha256').update(t).digest('hex');
export const randomPassword = () => crypto.randomBytes(9).toString('base64url');
