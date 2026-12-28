import cookieParser from 'cookie-parser';
import express from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import helmet from 'helmet';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './server/config.ts';
import { logger } from './server/logger.ts';
import adminRouter from './server/routes/admin.ts';
import aiRouter from './server/routes/ai.ts';
import authRouter from './server/routes/auth.ts';
import chatRouter from './server/routes/chat.ts';
import healthRouter from './server/routes/health.ts';
import matchesRouter from './server/routes/matches.ts';
import predictionsRouter from './server/routes/predictions.ts';
import { bootstrapAdminFromEnv } from './server/services/auth.ts';
import { redisCache } from './server/services/redis.ts';
import { cricketSimulator } from './server/services/simulator.ts';
import { initSocketServer } from './server/socket.ts';
import { dataStore } from './server/store/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function bootstrap() {
  await dataStore.init();
  await redisCache.connect();
  await bootstrapAdminFromEnv();

  const app = express();
  app.set('trust proxy', 1);

  // Security headers (relaxed CSP for Vite dev, fonts, and inline PWA scripts)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Global API rate limit
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path.startsWith('/health'),
  });
  app.use('/api', apiLimiter);

  // Register ALL API routes before static / SPA fallback
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/predictions', predictionsRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/admin', adminRouter);

  // Explicit 404 for unknown API paths so they never fall through to index.html
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Create shared HTTP server for Express + Socket.IO on same port/domain
  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer);

  const distDir = path.resolve(__dirname, 'dist');
  const hasProdBuild = config.isProduction && fs.existsSync(path.join(distDir, 'index.html'));

  if (hasProdBuild) {
    logger.info('Serving production React build from dist/');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/ws')) {
        res.status(404).end();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    logger.info('Starting Vite dev middleware on single server...');
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // Global error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error('Unhandled request error', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error.' });
    }
  });

  httpServer.listen(config.port, '0.0.0.0', async () => {
    logger.info(`Krikbuzz Live server listening on http://0.0.0.0:${config.port}`, {
      mode: config.nodeEnv,
      storage: dataStore.getMode(),
      redis: redisCache.isConnected() ? 'connected' : 'disabled',
    });

    // Resume live matches (including built-in "demo" match)
    await cricketSimulator.resumeActiveMatchesOnBoot();
  });

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    cricketSimulator.stopAll();
    io.close();
    httpServer.close(async () => {
      await redisCache.disconnect();
      await dataStore.disconnect();
      logger.info('Graceful shutdown complete.');
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error('Fatal startup error', err);
  process.exit(1);
});
