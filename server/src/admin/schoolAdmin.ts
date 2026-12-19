import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { badRequest } from '../errors.js';
import { recordAudit } from '../audit.js';
import { requireRole } from '../auth/middleware.js';
import { hashSecret } from '../auth/passwords.js';
import { parseInput, passkeySchema } from '../validation.js';
import { pageArgs, toPage } from '../pagination.js';

const statusFilterSchema = z
  .enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED'])
  .default('PENDING');
const passkeyChangeSchema = z.object({ passkey: passkeySchema });

export const schoolAdminRouter = Router();

schoolAdminRouter.get('/students', async (req, res) => {
  const viewer = requireRole(req, 'SCHOOL_ADMIN');
  const status = parseInput(statusFilterSchema, req.query.status);
  const rows = await db.user.findMany({
    where: { schoolId: viewer.schoolId, role: 'STUDENT', status },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true, username: true, displayName: true, status: true, createdAt: true },
    ...pageArgs(req.query.cursor),
  });
  const page = toPage(rows);
  res.json({ nextCursor: page.nextCursor, students: page.items });
});

/** Rotating the passkey only affects new registrations and future sign-ins; existing sessions stay valid. */
schoolAdminRouter.put('/passkey', async (req, res) => {
  const viewer = requireRole(req, 'SCHOOL_ADMIN');
  if (!viewer.schoolId) throw badRequest('Your account is not linked to a school');
  const { passkey } = parseInput(passkeyChangeSchema, req.body);

  await db.school.update({
    where: { id: viewer.schoolId },
    data: { passkeyHash: await hashSecret(passkey) },
  });
  await recordAudit({
    actorId: viewer.id,
    action: 'school.passkey.rotate',
    outcome: 'SUCCESS',
    targetType: 'School',
    targetId: viewer.schoolId,
    schoolId: viewer.schoolId,
  });
  res.status(204).end();
});
