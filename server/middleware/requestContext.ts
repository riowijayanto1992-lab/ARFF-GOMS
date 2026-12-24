import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedPrincipal } from '../../shared/types.ts';

declare global {
  namespace Express {
    interface Request {
      correlationId: string;
      bearerToken?: string;
      principal?: AuthenticatedPrincipal;
    }
  }
}

export function requestContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  const headerId = req.header('x-correlation-id');
  const isSafeHeader = headerId && /^[a-zA-Z0-9._-]{8,80}$/.test(headerId);
  const correlationId = isSafeHeader ? headerId : `cor_${crypto.randomUUID()}`;

  req.correlationId = correlationId;
  res.setHeader('X-Correlation-Id', correlationId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const forwardedProto = req.header('x-forwarded-proto');
  if (req.secure || forwardedProto === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Strict same-origin / configured APP_URL CORS (never wildcard on authenticated routes)
  const origin = req.header('origin');
  const allowedOrigin = process.env.APP_URL?.trim();
  const host = req.header('x-forwarded-host') || req.header('host');
  const sameHost = origin && host && (origin === `https://${host}` || origin === `http://${host}`);

  if (origin && (sameHost || (allowedOrigin && origin === allowedOrigin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, X-Correlation-Id, X-Airport-Code, X-Requested-With'
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}
