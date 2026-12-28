import { createClient, type RedisClientType } from 'redis';
import { config } from '../config.ts';
import { logger } from '../logger.ts';

class RedisCache {
  private client: RedisClientType | null = null;
  private connected = false;

  async connect(): Promise<void> {
    if (!config.redisUrl) {
      logger.info('REDIS_URL not configured; running without Redis cache.');
      return;
    }

    try {
      const client = createClient({ url: config.redisUrl });
      client.on('error', (err) => {
        logger.warn('Redis client error', { error: err instanceof Error ? err.message : String(err) });
        this.connected = false;
      });
      client.on('ready', () => {
        this.connected = true;
      });
      await client.connect();
      this.client = client as RedisClientType;
      this.connected = true;
      logger.info('Connected to Redis cache.');
    } catch (err) {
      logger.warn('Could not connect to Redis; continuing without cache.', {
        error: err instanceof Error ? err.message : String(err),
      });
      this.connected = false;
      this.client = null;
    }
  }

  isConnected(): boolean {
    return this.connected && this.client !== null;
  }

  async getJson<T>(key: string): Promise<T | null> {
    if (!this.isConnected() || !this.client) return null;
    try {
      const raw = await this.client.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds = 10): Promise<void> {
    if (!this.isConnected() || !this.client) return;
    try {
      await this.client.set(key, JSON.stringify(value), { EX: ttlSeconds });
    } catch {
      // Cache failures must never break live match operations
    }
  }

  async del(key: string): Promise<void> {
    if (!this.isConnected() || !this.client) return;
    try {
      await this.client.del(key);
    } catch {
      // Ignore cache invalidation error
    }
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      try {
        await this.client.quit();
      } catch {
        // Ignore shutdown error
      }
      this.client = null;
      this.connected = false;
    }
  }
}

export const redisCache = new RedisCache();
