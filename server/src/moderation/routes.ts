import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { db } from '../db.js';
import { AppError, forbidden, notFound } from '../errors.js';
import { recordAudit } from '../audit.js';
import { requireRole, requireViewer } from '../auth/middleware.js';
import { canModerate, type Viewer } from '../auth/policies.js';
import { requireReadableBoard } from '../boards/service.js';
import { idSchema, parseInput } from '../validation.js';
import { pageArgs, toPage } from '../pagination.js';
import { MAX_REPORT_REASON_LENGTH } from '../limits.js';

const newReportSchema = z.object({
  targetType: z.enum(['post', 'message']),
  targetId: idSchema,
  reason: z.string().trim().min(3).max(MAX_REPORT_REASON_LENGTH),
});
const resolutionSchema = z.object({ action: z.enum(['hide', 'dismiss']) });
const statusFilterSchema = z.enum(['OPEN', 'RESOLVED', 'DISMISSED']).default('OPEN');

const reportInclude = {
  reporter: { select: { username: true } },
  post: { include: { author: { include: { school: true } }, board: true } },
  message: { include: { sender: { include: { school: true } } } },
} as const;
type ReportWithContent = Prisma.ReportGetPayload<{ include: typeof reportInclude }>;

export const moderationRouter = Router();

/** Any signed-in user can report content they are able to see. */
moderationRouter.post('/reports', async (req, res) => {
  const viewer = requireViewer(req);
  const input = parseInput(newReportSchema, req.body);
  const authorSchoolId =
    input.targetType === 'post'
      ? await authorSchoolOfVisiblePost(input.targetId, viewer)
      : await authorSchoolOfVisibleMessage(input.targetId, viewer);

  const report = await db.report.create({
    data: {
      reporterId: viewer.id,
      reason: input.reason,
      authorSchoolId,
      postId: input.targetType === 'post' ? input.targetId : null,
      messageId: input.targetType === 'message' ? input.targetId : null,
    },
  });
  await recordAudit({
    actorId: viewer.id,
    action: 'report.create',
    outcome: 'SUCCESS',
    targetType: 'Report',
    targetId: report.id,
    schoolId: authorSchoolId,
  });
  res.status(201).json({ id: report.id });
});

moderationRouter.get('/reports', async (req, res) => {
  const viewer = requireRole(req, 'SCHOOL_ADMIN', 'CENTRAL_ADMIN');
  const status = parseInput(statusFilterSchema, req.query.status);
  const rows = await db.report.findMany({
    where: { status, ...reportScopeFor(viewer) },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: reportInclude,
    ...pageArgs(req.query.cursor),
  });
  const page = toPage(rows);
  res.json({ nextCursor: page.nextCursor, reports: page.items.map(toReportView) });
});

moderationRouter.post('/reports/:reportId/resolve', async (req, res) => {
  const viewer = requireRole(req, 'SCHOOL_ADMIN', 'CENTRAL_ADMIN');
  const reportId = parseInput(idSchema, req.params.reportId);
  const { action } = parseInput(resolutionSchema, req.body);

  const report = await db.report.findUnique({ where: { id: reportId }, include: reportInclude });
  if (!report) throw notFound('Report');
  if (!canModerate(viewer, moderationScopeOf(report))) throw forbidden();
  if (report.status !== 'OPEN')
    throw new AppError(409, 'ALREADY_RESOLVED', 'This report has already been handled');

  await db.$transaction(async (transaction) => {
    if (action === 'hide') await hideReportedContent(transaction, report, viewer);
    await transaction.report.update({
      where: { id: report.id },
      data: {
        status: action === 'hide' ? 'RESOLVED' : 'DISMISSED',
        resolvedAt: new Date(),
        resolvedById: viewer.id,
      },
    });
    await recordAudit(
      {
        actorId: viewer.id,
        action: `report.${action}`,
        outcome: 'SUCCESS',
        targetType: 'Report',
        targetId: report.id,
        schoolId: report.authorSchoolId,
      },
      transaction,
    );
  });
  res.status(204).end();
});

/** Moderators can also remove a post directly while reading a board. */
moderationRouter.post('/posts/:postId/hide', async (req, res) => {
  const viewer = requireRole(req, 'SCHOOL_ADMIN', 'CENTRAL_ADMIN');
  const postId = parseInput(idSchema, req.params.postId);
  const post = await db.post.findUnique({
    where: { id: postId },
    include: { author: true, board: true },
  });
  if (!post) throw notFound('Post');
  if (
    !canModerate(viewer, {
      authorSchoolId: post.author.schoolId,
      boardSchoolId: post.board.schoolId,
    })
  )
    throw forbidden();

  await db.$transaction(async (transaction) => {
    await transaction.post.update({
      where: { id: post.id },
      data: { hiddenAt: new Date(), hiddenById: viewer.id },
    });
    await recordAudit(
      {
        actorId: viewer.id,
        action: 'post.hide',
        outcome: 'SUCCESS',
        targetType: 'Post',
        targetId: post.id,
        schoolId: post.author.schoolId,
      },
      transaction,
    );
  });
  res.status(204).end();
});

async function authorSchoolOfVisiblePost(postId: string, viewer: Viewer) {
  const post = await db.post.findUnique({ where: { id: postId }, include: { author: true } });
  if (!post) throw notFound('Post');
  await requireReadableBoard(post.boardId, viewer);
  return post.author.schoolId;
}

async function authorSchoolOfVisibleMessage(messageId: string, viewer: Viewer) {
  const message = await db.message.findUnique({
    where: { id: messageId },
    include: { sender: true, conversation: { include: { participants: true } } },
  });
  const isParticipant = message?.conversation.participants.some(
    (participant) => participant.userId === viewer.id,
  );
  if (!message || !isParticipant) throw notFound('Message');
  return message.sender.schoolId;
}

/** School admins see reports about their own students and about their school board. */
function reportScopeFor(viewer: Viewer): Prisma.ReportWhereInput {
  if (viewer.role === 'CENTRAL_ADMIN') return {};
  return {
    OR: [{ authorSchoolId: viewer.schoolId }, { post: { board: { schoolId: viewer.schoolId } } }],
  };
}

function moderationScopeOf(report: ReportWithContent) {
  return {
    authorSchoolId: report.authorSchoolId,
    boardSchoolId: report.post?.board.schoolId ?? null,
  };
}

async function hideReportedContent(
  transaction: Prisma.TransactionClient,
  report: ReportWithContent,
  viewer: Viewer,
) {
  const hidden = { hiddenAt: new Date(), hiddenById: viewer.id };
  if (report.postId) await transaction.post.update({ where: { id: report.postId }, data: hidden });
  if (report.messageId)
    await transaction.message.update({ where: { id: report.messageId }, data: hidden });
}

function toReportView(report: ReportWithContent) {
  const content = report.post ?? report.message;
  const author = report.post?.author ?? report.message?.sender;
  return {
    id: report.id,
    status: report.status,
    reason: report.reason,
    createdAt: report.createdAt,
    reportedBy: report.reporter.username,
    targetType: report.post ? 'post' : 'message',
    // Moderators see exactly the reported item, never the rest of a private conversation.
    content: content?.body ?? null,
    isHidden: content?.hiddenAt != null,
    author: author
      ? {
          username: author.username,
          displayName: author.displayName,
          schoolName: author.school?.name ?? 'Axon',
          userId: author.id,
        }
      : null,
  };
}
