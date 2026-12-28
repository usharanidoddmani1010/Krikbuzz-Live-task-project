import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserDTO, UserRole } from '../../shared/types.ts';
import { config } from '../config.ts';
import { logger } from '../logger.ts';
import { dataStore } from '../store/db.ts';

export const AUTH_COOKIE_NAME = 'kb_session';

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserDTO;
    }
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(user: { id: string; email: string; role: UserRole; name: string }): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  };
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, config.jwtSecret) as TokenPayload;
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, req: Request, token: string): void {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https' || config.isProduction;

  if (isHttps) {
    // Emit Partitioned SameSite=None cookie for iframe compatibility in HTTPS environments
    res.setHeader(
      'Set-Cookie',
      `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${7 * 24 * 3600}`
    );
  } else {
    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: 7 * 24 * 3600 * 1000,
    });
  }
}

export function clearAuthCookie(res: Response, req: Request): void {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https' || config.isProduction;
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${AUTH_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
    );
  } else {
    res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
  }
}

function extractToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (cookieToken && typeof cookieToken === 'string') {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function verifyCookieMutationOrigin(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  if (req.headers['x-requested-with']) return true;
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser client
  try {
    const originHost = new URL(origin).host;
    const expectedHost = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
    return originHost === expectedHost.split(',')[0].trim();
  } catch {
    return false;
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const { token } = extractToken(req);
  if (!token) {
    next();
    return;
  }
  const payload = verifyAuthToken(token);
  if (!payload) {
    next();
    return;
  }
  const user = await dataStore.findUserById(payload.sub);
  if (user) {
    req.user = user;
  }
  next();
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { token, viaCookie } = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  if (viaCookie && !verifyCookieMutationOrigin(req)) {
    res.status(403).json({ error: 'Request origin validation failed.' });
    return;
  }
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const user = await dataStore.findUserById(payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  req.user = user;
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  await requireAuth(req, res, () => {
    if (!req.user || req.user.role !== 'admin') {
      res.status(403).json({ error: 'Admin permission required.' });
      return;
    }
    next();
  });
}

export async function bootstrapAdminFromEnv(): Promise<void> {
  if (!config.adminEmail || !config.adminPassword) {
    return;
  }
  const existing = await dataStore.findUserByEmail(config.adminEmail);
  if (existing) {
    // Never auto-promote an existing fan account to admin
    if (existing.role !== 'admin') {
      logger.warn('ADMIN_EMAIL matches an existing fan account; refusing automatic role promotion.');
    }
    return;
  }
  const passwordHash = await hashPassword(config.adminPassword);
  await dataStore.createUser({
    name: 'Krikbuzz Admin',
    email: config.adminEmail,
    passwordHash,
    role: 'admin',
  });
  logger.info('Bootstrapped admin account from ADMIN_EMAIL/ADMIN_PASSWORD environment variables.');
}
