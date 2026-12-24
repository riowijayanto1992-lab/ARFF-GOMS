import type { NextFunction, Request, Response } from 'express';
import { AppError } from './sanitize.ts';

interface WindowEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  name: string;
  windowMs: number;
  maxRequests: number;
  message?: string;
}

export function createInMemoryRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, WindowEntry>();

  return function rateLimit(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    // Periodically prune expired entries to keep memory bounded
    if (buckets.size > 1000) {
      for (const [key, entry] of buckets.entries()) {
        if (now >= entry.resetAt) {
          buckets.delete(key);
        }
      }
    }

    const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.name}:${clientKey}`;
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - 1)));
      next();
      return;
    }

    existing.count += 1;
    const remaining = Math.max(0, options.maxRequests - existing.count);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (existing.count > options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      next(
        new AppError(
          429,
          'RATE_LIMITED',
          options.message ??
            `Terlalu banyak percobaan. Silakan tunggu ${retryAfterSec} detik sebelum mencoba kembali.`
        )
      );
      return;
    }

    next();
  };
}
