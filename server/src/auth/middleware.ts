import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@prisma/client';
import { AppError, forbidden } from '../errors.js';
import { config } from '../config.js';
import { findSessionUser, SESSION_COOKIE } from './sessions.js';
import { isActive, type Viewer } from './policies.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express request augmentation requires a namespace
  namespace Express {
    interface Request {
      viewer?: Viewer;
    }
  }
}

/** Attaches the signed-in user, re-checking account status on every request so suspension is immediate. */
export async function loadViewer(req: Request, _res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token === 'string') {
    const user = await findSessionUser(token);
    if (user && isActive(user.status)) {
      req.viewer = { id: user.id, role: user.role, schoolId: user.schoolId };
    }
  }
  next();
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** CSRF defence alongside SameSite cookies: state-changing requests must come from our own origin. */
export function rejectForeignOrigins(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get('origin');
  const isForeign = origin !== undefined && !config.allowedOrigins.includes(origin);
  if (!SAFE_METHODS.has(req.method) && isForeign) {
    throw forbidden('Request origin is not allowed');
  }
  next();
}

export function requireViewer(req: Request): Viewer {
  if (!req.viewer) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
  return req.viewer;
}

export function requireRole(req: Request, ...allowedRoles: Role[]): Viewer {
  const viewer = requireViewer(req);
  if (!allowedRoles.includes(viewer.role)) throw forbidden();
  return viewer;
}
