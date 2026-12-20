import { rateLimit } from 'express-rate-limit';

export const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
export const ONE_HOUR_MS = 60 * 60 * 1000;

interface LimiterOptions {
  windowMs: number;
  limit: number;
  /** Shown to the user, e.g. "15 minutes". */
  waitDescription: string;
}

/** Rate limiter that answers in the API's normal JSON error shape, so the app can show the message. */
export function createRateLimiter({ windowMs, limit, waitDescription }: LimiterOptions) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: `Too many attempts. Please wait ${waitDescription} and try again.`,
      },
    },
  });
}
