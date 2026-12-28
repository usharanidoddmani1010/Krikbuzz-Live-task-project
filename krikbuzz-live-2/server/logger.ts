export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    if (meta) {
      console.log(`[krikbuzz] ${message}`, JSON.stringify(meta));
    } else {
      console.log(`[krikbuzz] ${message}`);
    }
  },
  warn(message: string, meta?: Record<string, unknown>) {
    if (meta) {
      console.warn(`[krikbuzz] WARN: ${message}`, JSON.stringify(meta));
    } else {
      console.warn(`[krikbuzz] WARN: ${message}`);
    }
  },
  error(message: string, err?: unknown) {
    console.error(`[krikbuzz] ERROR: ${message}`, err instanceof Error ? err.message : err ?? '');
  },
};
