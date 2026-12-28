import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.ts';
import {
  clearAuthCookie,
  hashPassword,
  normalizeEmail,
  requireAuth,
  setAuthCookie,
  signAuthToken,
  verifyPassword,
} from '../services/auth.ts';
import { dataStore } from '../store/db.ts';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again shortly.' },
});

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(60),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(60),
});

router.post('/signup', authLimiter, async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup data.' });
    return;
  }

  const email = normalizeEmail(parsed.data.email);
  const existing = await dataStore.findUserByEmail(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  try {
    const passwordHash = await hashPassword(parsed.data.password);
    // Normal signup always assigns role 'fan'
    const user = await dataStore.createUser({
      name: parsed.data.name,
      email,
      passwordHash,
      role: 'fan',
    });
    const token = signAuthToken(user);
    setAuthCookie(res, req, token);
    res.status(201).json({ user, token });
  } catch (err: any) {
    if (err?.code === 11000) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    res.status(500).json({ error: 'Could not create account.' });
  }
});

router.post('/login', authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }

  const email = normalizeEmail(parsed.data.email);
  const found = await dataStore.findUserByEmail(email);
  if (!found) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const ok = await verifyPassword(parsed.data.password, found.passwordHash);
  if (!ok) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = await dataStore.findUserById(found.id);
  if (!user) {
    res.status(401).json({ error: 'Account unavailable.' });
    return;
  }

  const token = signAuthToken(user);
  setAuthCookie(res, req, token);
  res.json({ user, token });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res, req);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.patch('/profile', requireAuth, async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
    return;
  }
  const updated = await dataStore.updateUserName(req.user!.id, parsed.data.name);
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: updated });
});

// Check whether first-run admin setup is available (only when ADMIN_PASSWORD env var is unset AND no admin exists yet)
router.get('/admin-status', async (_req, res) => {
  const hasAdmin = await dataStore.hasAnyAdmin();
  const envConfigured = Boolean(config.adminEmail && config.adminPassword);
  res.json({
    adminConfigured: hasAdmin || envConfigured,
    canClaimFirstAdmin: !hasAdmin && !envConfigured,
  });
});

let claimingAdmin = false;
router.post('/setup-admin', authLimiter, async (req, res) => {
  if (config.adminEmail && config.adminPassword) {
    res.status(403).json({ error: 'Admin account is already managed by environment configuration.' });
    return;
  }
  if (claimingAdmin) {
    res.status(409).json({ error: 'Admin setup already in progress.' });
    return;
  }
  claimingAdmin = true;
  try {
    const hasAdmin = await dataStore.hasAnyAdmin();
    if (hasAdmin) {
      res.status(403).json({ error: 'An admin account has already been created.' });
      return;
    }

    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin setup input.' });
      return;
    }
    const email = normalizeEmail(parsed.data.email);
    const existing = await dataStore.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'That email is already registered. Use a separate email for the admin account.' });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await dataStore.createUser({
      name: parsed.data.name,
      email,
      passwordHash,
      role: 'admin',
    });
    const token = signAuthToken(user);
    setAuthCookie(res, req, token);
    res.status(201).json({ user, token });
  } finally {
    claimingAdmin = false;
  }
});

export default router;
