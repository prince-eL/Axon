import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { badRequest, notFound } from '../errors.js';
import { requireViewer } from '../auth/middleware.js';
import { idSchema, parseInput, usernameSchema } from '../validation.js';
import {
  createPost,
  describeBoard,
  findGlobalBoard,
  findPersonalBoard,
  findSchoolBoard,
  listPosts,
} from './service.js';
import { MAX_POST_LENGTH } from '../limits.js';

const postSchema = z.object({ body: z.string().trim().min(1).max(MAX_POST_LENGTH) });
const accessDecisionSchema = z.object({ decision: z.enum(['approve', 'remove']) });

export const boardsRouter = Router();

boardsRouter.get('/global', async (req, res) => {
  const viewer = requireViewer(req);
  res.json(await describeBoard(await findGlobalBoard(), viewer));
});

boardsRouter.get('/school', async (req, res) => {
  const viewer = requireViewer(req);
  if (!viewer.schoolId) throw badRequest('You do not belong to a school');
  res.json(await describeBoard(await findSchoolBoard(viewer.schoolId), viewer));
});

boardsRouter.get('/personal/me', async (req, res) => {
  const viewer = requireViewer(req);
  res.json(await describeBoard(await findPersonalBoard(viewer.id), viewer));
});

boardsRouter.get('/personal/me/access-requests', async (req, res) => {
  const viewer = requireViewer(req);
  const board = await findPersonalBoard(viewer.id);
  const grants = await db.boardAccess.findMany({
    where: { boardId: board.id },
    include: { user: { include: { school: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(
    grants.map((grant) => ({
      userId: grant.userId,
      username: grant.user.username,
      displayName: grant.user.displayName,
      schoolName: grant.user.school?.name ?? 'Axon',
      status: grant.status,
    })),
  );
});

boardsRouter.post('/personal/me/access-requests/:userId', async (req, res) => {
  const viewer = requireViewer(req);
  const userId = parseInput(idSchema, req.params.userId);
  const { decision } = parseInput(accessDecisionSchema, req.body);
  const board = await findPersonalBoard(viewer.id);
  const where = { boardId_userId: { boardId: board.id, userId } };

  const grant = await db.boardAccess.findUnique({ where });
  if (!grant) throw notFound('Access request');

  if (decision === 'approve') {
    await db.boardAccess.update({ where, data: { status: 'APPROVED' } });
  } else {
    await db.boardAccess.delete({ where });
  }
  res.status(204).end();
});

boardsRouter.get('/personal/:username', async (req, res) => {
  const viewer = requireViewer(req);
  const owner = await findActiveUser(parseInput(usernameSchema, req.params.username));
  res.json(await describeBoard(await findPersonalBoard(owner.id), viewer));
});

boardsRouter.post('/personal/:username/access-request', async (req, res) => {
  const viewer = requireViewer(req);
  const owner = await findActiveUser(parseInput(usernameSchema, req.params.username));
  if (owner.id === viewer.id) throw badRequest('This is your own board');

  const board = await findPersonalBoard(owner.id);
  await db.boardAccess.upsert({
    where: { boardId_userId: { boardId: board.id, userId: viewer.id } },
    update: {},
    create: { boardId: board.id, userId: viewer.id },
  });
  res.status(202).json({ accessStatus: 'PENDING' });
});

boardsRouter.get('/:boardId/posts', async (req, res) => {
  const viewer = requireViewer(req);
  const boardId = parseInput(idSchema, req.params.boardId);
  res.json(await listPosts(boardId, viewer, req.query.cursor));
});

boardsRouter.post('/:boardId/posts', async (req, res) => {
  const viewer = requireViewer(req);
  const boardId = parseInput(idSchema, req.params.boardId);
  const { body } = parseInput(postSchema, req.body);
  res.status(201).json(await createPost(boardId, viewer, body));
});

async function findActiveUser(username: string) {
  const user = await db.user.findUnique({ where: { username } });
  if (!user || user.status !== 'ACTIVE') throw notFound('User');
  return user;
}
