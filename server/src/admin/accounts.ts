import { Router } from 'express';
import { z } from 'zod';
import type { AccountStatus } from '@prisma/client';
import { db } from '../db.js';
import { AppError, forbidden, notFound } from '../errors.js';
import { recordAudit } from '../audit.js';
import { requireRole } from '../auth/middleware.js';
import { canManageAccount } from '../auth/policies.js';
import { deleteAllSessionsForUser } from '../auth/sessions.js';
import { idSchema, parseInput } from '../validation.js';

type AccountAction = 'approve' | 'reject' | 'suspend' | 'reinstate';

/** Each action is only valid from one status; anything else is a conflict, not a silent no-op. */
const TRANSITIONS: Record<AccountAction, { from: AccountStatus; to: AccountStatus }> = {
  approve: { from: 'PENDING', to: 'ACTIVE' },
  reject: { from: 'PENDING', to: 'REJECTED' },
  suspend: { from: 'ACTIVE', to: 'SUSPENDED' },
  reinstate: { from: 'SUSPENDED', to: 'ACTIVE' },
};

const actionSchema = z.object({ action: z.enum(['approve', 'reject', 'suspend', 'reinstate']) });

export const accountsRouter = Router();

accountsRouter.post('/:userId/status', async (req, res) => {
  const viewer = requireRole(req, 'SCHOOL_ADMIN', 'CENTRAL_ADMIN');
  const userId = parseInput(idSchema, req.params.userId);
  const { action } = parseInput(actionSchema, req.body);

  const account = await db.user.findUnique({ where: { id: userId } });
  if (!account) throw notFound('Account');
  if (!canManageAccount(viewer, account)) {
    await recordAudit({
      actorId: viewer.id,
      action: `account.${action}`,
      outcome: 'FAILURE',
      targetType: 'User',
      targetId: userId,
      schoolId: account.schoolId,
      metadata: { reason: 'NOT_AUTHORISED' },
    });
    throw forbidden();
  }

  const transition = TRANSITIONS[action];
  if (account.status !== transition.from) {
    throw new AppError(
      409,
      'INVALID_STATUS',
      `Cannot ${action} an account that is ${account.status.toLowerCase()}`,
    );
  }

  // The status check in the WHERE clause prevents two admins racing on the same account.
  const updated = await db.user.updateMany({
    where: { id: userId, status: transition.from },
    data: { status: transition.to },
  });
  if (updated.count === 0)
    throw new AppError(
      409,
      'INVALID_STATUS',
      'The account changed while you were acting on it. Please refresh',
    );
  if (action === 'suspend') await deleteAllSessionsForUser(userId);

  await recordAudit({
    actorId: viewer.id,
    action: `account.${action}`,
    outcome: 'SUCCESS',
    targetType: 'User',
    targetId: userId,
    schoolId: account.schoolId,
  });
  res.json({ id: userId, status: transition.to });
});
