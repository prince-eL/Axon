import { Router, type Response } from 'express';
import { createRateLimiter, FIFTEEN_MINUTES_MS, ONE_HOUR_MS } from '../rateLimiting.js';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { db } from '../db.js';
import { config } from '../config.js';
import { AppError, badRequest } from '../errors.js';
import { recordAudit } from '../audit.js';
import {
  parseInput,
  passkeySchema,
  passwordSchema,
  usernameSchema,
  idSchema,
} from '../validation.js';
import { DUMMY_HASH_PROMISE, hashSecret, secretsMatch, verifySecret } from './passwords.js';
import { createSession, deleteSession, SESSION_COOKIE, SESSION_LIFETIME_MS } from './sessions.js';
import { decideLogin } from './loginRules.js';
import { requireViewer } from './middleware.js';

const loginLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 10,
  waitDescription: '15 minutes',
});
const registerLimiter = createRateLimiter({
  windowMs: ONE_HOUR_MS,
  limit: 10,
  waitDescription: 'an hour',
});

const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1).max(128),
  passkey: z.string().min(1).max(128),
});

const registerSchema = z.object({
  schoolId: idSchema,
  username: usernameSchema,
  displayName: z.string().trim().min(2).max(60),
  password: passwordSchema,
  passkey: passkeySchema,
});

export const authRouter = Router();

authRouter.post('/register', registerLimiter, async (req, res) => {
  const input = parseInput(registerSchema, req.body);

  const school = await db.school.findUnique({ where: { id: input.schoolId } });
  if (!school) throw badRequest('Please choose your school from the list');

  const passkeyIsValid = await verifySecret(input.passkey, school.passkeyHash);
  if (!passkeyIsValid) {
    await recordAudit({
      actorId: null,
      action: 'auth.register',
      outcome: 'FAILURE',
      schoolId: school.id,
      metadata: { reason: 'BAD_PASSKEY' },
    });
    throw badRequest('The school passkey is incorrect. Ask your school administrator for it');
  }

  const existing = await db.user.findUnique({ where: { username: input.username } });
  if (existing) throw new AppError(409, 'USERNAME_TAKEN', 'That username is already taken');

  const user = await db.user.create({
    data: {
      username: input.username,
      displayName: input.displayName,
      passwordHash: await hashSecret(input.password),
      role: 'STUDENT',
      status: 'PENDING',
      schoolId: school.id,
    },
  });
  await recordAudit({
    actorId: user.id,
    action: 'auth.register',
    outcome: 'SUCCESS',
    targetType: 'User',
    targetId: user.id,
    schoolId: school.id,
  });

  res.status(201).json({
    status: 'PENDING',
    message: 'Account created. Your school administrator must approve it before you can sign in.',
  });
});

authRouter.post('/login', loginLimiter, async (req, res) => {
  const input = parseInput(loginSchema, req.body);

  const user = await db.user.findUnique({
    where: { username: input.username },
    include: { school: true },
  });
  const credentialsAreValid = await checkCredentials(user, input);
  const decision = decideLogin(user?.status ?? null, credentialsAreValid);

  await recordAudit({
    actorId: user?.id ?? null,
    action: 'auth.login',
    outcome: decision.allowed ? 'SUCCESS' : 'FAILURE',
    schoolId: user?.schoolId,
    metadata: decision.allowed ? undefined : { reason: decision.reason },
  });

  if (!decision.allowed) {
    const status = decision.reason === 'INVALID_CREDENTIALS' ? 401 : 403;
    throw new AppError(status, decision.reason, decision.message);
  }

  await replaceSessionCookie(res, req.cookies?.[SESSION_COOKIE], user!.id);
  res.json(await loadProfile(user!.id));
});

authRouter.post('/logout', async (req, res) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token === 'string') await deleteSession(token);
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  res.status(204).end();
});

authRouter.get('/me', async (req, res) => {
  const viewer = requireViewer(req);
  res.json(await loadProfile(viewer.id));
});

type UserWithSchool = Prisma.UserGetPayload<{ include: { school: true } }> | null;

/** Always runs both checks, even for unknown users, so timing does not reveal which part was wrong. */
async function checkCredentials(
  user: UserWithSchool,
  input: z.infer<typeof loginSchema>,
): Promise<boolean> {
  if (!user) {
    await verifySecret(input.password, await DUMMY_HASH_PROMISE);
    return false;
  }
  const passwordIsValid = await verifySecret(input.password, user.passwordHash);
  const passkeyIsValid = await checkPasskey(user, input.passkey);
  return passwordIsValid && passkeyIsValid;
}

async function checkPasskey(user: NonNullable<UserWithSchool>, passkey: string): Promise<boolean> {
  // The central admin belongs to no school; its passkey lives in server configuration.
  if (user.role === 'CENTRAL_ADMIN') return secretsMatch(passkey, config.centralPasskey);
  if (!user.school) return false;
  return verifySecret(passkey, user.school.passkeyHash);
}

/** Issues a fresh session on every login (prevents session fixation) and drops any previous one. */
async function replaceSessionCookie(res: Response, previousToken: unknown, userId: string) {
  if (typeof previousToken === 'string') await deleteSession(previousToken);
  const token = await createSession(userId);
  res.cookie(SESSION_COOKIE, token, { ...sessionCookieOptions(), maxAge: SESSION_LIFETIME_MS });
}

function sessionCookieOptions() {
  return { httpOnly: true, sameSite: 'lax' as const, secure: config.isProduction, path: '/' };
}

export async function loadProfile(userId: string) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    include: { school: true },
  });
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    school: user.school ? { id: user.school.id, name: user.school.name } : null,
  };
}
