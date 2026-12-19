import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { AppError } from '../errors.js';
import { recordAudit } from '../audit.js';
import { requireRole } from '../auth/middleware.js';
import { hashSecret } from '../auth/passwords.js';
import {
  idSchema,
  parseInput,
  passkeySchema,
  passwordSchema,
  usernameSchema,
} from '../validation.js';

const AUDIT_PAGE_SIZE = 100;

const newSchoolSchema = z.object({
  name: z.string().trim().min(3).max(120),
  district: z.string().trim().max(80).optional(),
  country: z.string().trim().min(2).max(60).default('Uganda'),
  passkey: passkeySchema,
  admin: z.object({
    username: usernameSchema,
    displayName: z.string().trim().min(2).max(60),
    password: passwordSchema,
  }),
});

export const centralRouter = Router();

centralRouter.get('/schools', async (req, res) => {
  requireRole(req, 'CENTRAL_ADMIN');
  const schools = await db.school.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      district: true,
      country: true,
      createdAt: true,
      _count: { select: { users: true } },
    },
  });
  res.json(schools.map(({ _count, ...school }) => ({ ...school, memberCount: _count.users })));
});

/** Creates a school, its private board and its first school admin as one unit. */
centralRouter.post('/schools', async (req, res) => {
  const viewer = requireRole(req, 'CENTRAL_ADMIN');
  const input = parseInput(newSchoolSchema, req.body);
  await assertSchoolCanBeCreated(input.name, input.admin.username);

  const [passkeyHash, passwordHash] = await Promise.all([
    hashSecret(input.passkey),
    hashSecret(input.admin.password),
  ]);
  const school = await db.$transaction(async (transaction) => {
    const created = await transaction.school.create({
      data: {
        name: input.name,
        district: input.district,
        country: input.country,
        passkeyHash,
        board: { create: { kind: 'SCHOOL' } },
      },
    });
    await transaction.user.create({
      data: {
        username: input.admin.username,
        displayName: input.admin.displayName,
        passwordHash,
        role: 'SCHOOL_ADMIN',
        status: 'ACTIVE',
        schoolId: created.id,
      },
    });
    await recordAudit(
      {
        actorId: viewer.id,
        action: 'school.create',
        outcome: 'SUCCESS',
        targetType: 'School',
        targetId: created.id,
        schoolId: created.id,
      },
      transaction,
    );
    return created;
  });
  res.status(201).json({ id: school.id, name: school.name });
});

centralRouter.get('/schools/:schoolId/members', async (req, res) => {
  requireRole(req, 'CENTRAL_ADMIN');
  const schoolId = parseInput(idSchema, req.params.schoolId);
  const members = await db.user.findMany({
    where: { schoolId },
    orderBy: [{ role: 'asc' }, { username: 'asc' }],
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });
  res.json(members);
});

centralRouter.get('/audit', async (req, res) => {
  requireRole(req, 'CENTRAL_ADMIN');
  const before = parseInput(z.coerce.bigint().positive().optional(), req.query.before);
  const entries = await db.auditLog.findMany({
    where: before ? { id: { lt: before } } : {},
    orderBy: { id: 'desc' },
    take: AUDIT_PAGE_SIZE,
  });
  const actorIds = [...new Set(entries.flatMap((entry) => (entry.actorId ? [entry.actorId] : [])))];
  const actors = await db.user.findMany({
    where: { id: { in: actorIds } },
    select: { id: true, username: true },
  });
  const usernameById = new Map(actors.map((actor) => [actor.id, actor.username]));

  res.json({
    nextBefore:
      entries.length === AUDIT_PAGE_SIZE ? entries[entries.length - 1]!.id.toString() : null,
    entries: entries.map((entry) => ({
      ...entry,
      id: entry.id.toString(),
      actor: entry.actorId ? (usernameById.get(entry.actorId) ?? 'unknown') : 'anonymous',
    })),
  });
});

async function assertSchoolCanBeCreated(name: string, adminUsername: string) {
  const [existingSchool, existingUser] = await Promise.all([
    db.school.findUnique({ where: { name } }),
    db.user.findUnique({ where: { username: adminUsername } }),
  ]);
  if (existingSchool)
    throw new AppError(409, 'SCHOOL_EXISTS', 'A school with that name is already on Axon');
  if (existingUser)
    throw new AppError(409, 'USERNAME_TAKEN', 'That admin username is already taken');
}
