import { Router } from 'express';
import { createRateLimiter, FIFTEEN_MINUTES_MS } from './rateLimiting.js';
import { db } from './db.js';
import { notFound } from './errors.js';
import { requireViewer } from './auth/middleware.js';
import { parseInput, usernameSchema } from './validation.js';

const lookupLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 60,
  waitDescription: '15 minutes',
});

export const directoryRouter = Router();

/** School names are public so students can pick theirs when registering. */
directoryRouter.get('/schools', async (_req, res) => {
  const schools = await db.school.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true, district: true },
  });
  res.json(schools);
});

/**
 * Exact-username lookup only, like an email address. There is deliberately no search,
 * so strangers cannot browse lists of children.
 */
directoryRouter.get('/users/:username', lookupLimiter, async (req, res) => {
  requireViewer(req);
  const username = parseInput(usernameSchema, req.params.username);
  const user = await db.user.findUnique({ where: { username }, include: { school: true } });
  if (!user || user.status !== 'ACTIVE' || user.role === 'CENTRAL_ADMIN') throw notFound('User');
  res.json({
    username: user.username,
    displayName: user.displayName,
    schoolName: user.school?.name ?? 'Axon',
  });
});
