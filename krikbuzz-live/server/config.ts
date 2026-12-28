import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const rawJwtSecret = process.env.JWT_SECRET?.trim();
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

if (!rawJwtSecret && process.env.NODE_ENV === 'production') {
  console.warn(
    '[config] JWT_SECRET is not set. Using an ephemeral runtime secret; sessions will reset on restart. Set JWT_SECRET in your hosting environment.'
  );
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 3000,
  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  mongodbDbName: process.env.MONGODB_DB_NAME?.trim() || 'krikbuzz_live',
  jwtSecret: rawJwtSecret || ephemeralJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-helium',
  autoAiCommentary: process.env.AUTO_AI_COMMENTARY?.trim().toLowerCase() === 'true',
  redisUrl: process.env.REDIS_URL?.trim() || '',
  adminEmail: process.env.ADMIN_EMAIL?.trim().toLowerCase() || '',
  adminPassword: process.env.ADMIN_PASSWORD?.trim() || '',
  ballIntervalMs: 2500,
};
