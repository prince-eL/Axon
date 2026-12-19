import type { Prisma } from '@prisma/client';
import { db } from './db.js';
import { logger } from './logger.js';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  outcome: 'SUCCESS' | 'FAILURE';
  targetType?: string;
  targetId?: string;
  schoolId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

/** Records a security or moderation event. Never pass passwords, passkeys or message bodies here. */
export async function recordAudit(entry: AuditEntry, client: Prisma.TransactionClient = db) {
  await client.auditLog.create({ data: entry });
  logger.info({ audit: { ...entry, metadata: undefined } }, 'audit event');
}
