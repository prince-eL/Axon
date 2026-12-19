import { Router } from 'express';
import { z } from 'zod';
import { requireViewer } from '../auth/middleware.js';
import { idSchema, parseInput, usernameSchema } from '../validation.js';
import { MAX_MESSAGE_LENGTH, MAX_RECIPIENTS, MAX_SUBJECT_LENGTH } from '../limits.js';
import { listConversations, readConversation, sendMessage, startConversation } from './service.js';

const messageBodySchema = z.string().trim().min(1).max(MAX_MESSAGE_LENGTH);
const newConversationSchema = z.object({
  subject: z.string().trim().min(1).max(MAX_SUBJECT_LENGTH),
  recipientUsernames: z.array(usernameSchema).min(1).max(MAX_RECIPIENTS),
  body: messageBodySchema,
});

export const conversationsRouter = Router();

conversationsRouter.get('/', async (req, res) => {
  const viewer = requireViewer(req);
  res.json(await listConversations(viewer, req.query.cursor));
});

conversationsRouter.post('/', async (req, res) => {
  const viewer = requireViewer(req);
  const input = parseInput(newConversationSchema, req.body);
  res.status(201).json(await startConversation(viewer, input));
});

conversationsRouter.get('/:conversationId', async (req, res) => {
  const viewer = requireViewer(req);
  const conversationId = parseInput(idSchema, req.params.conversationId);
  res.json(await readConversation(conversationId, viewer, req.query.cursor));
});

conversationsRouter.post('/:conversationId/messages', async (req, res) => {
  const viewer = requireViewer(req);
  const conversationId = parseInput(idSchema, req.params.conversationId);
  const body = parseInput(messageBodySchema, req.body?.body);
  await sendMessage(conversationId, viewer, body);
  res.status(201).end();
});
