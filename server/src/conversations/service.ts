import type { Prisma } from '@prisma/client';
import { db } from '../db.js';
import { badRequest, notFound } from '../errors.js';
import { pageArgs, toPage } from '../pagination.js';
import type { Viewer } from '../auth/policies.js';

export interface NewConversation {
  subject: string;
  recipientUsernames: string[];
  body: string;
}

const participantInclude = {
  participants: { include: { user: { include: { school: true } } } },
} as const;

export async function listConversations(viewer: Viewer, cursor: unknown) {
  const rows = await db.conversation.findMany({
    where: { participants: { some: { userId: viewer.id } } },
    orderBy: [{ lastMessageAt: 'desc' }, { id: 'desc' }],
    include: {
      ...participantInclude,
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    ...pageArgs(cursor),
  });
  const page = toPage(rows);
  return {
    nextCursor: page.nextCursor,
    conversations: page.items.map((conversation) => {
      const mine = conversation.participants.find(
        (participant) => participant.userId === viewer.id,
      );
      const lastMessage = conversation.messages[0];
      return {
        id: conversation.id,
        subject: conversation.subject,
        lastMessageAt: conversation.lastMessageAt,
        isUnread: !mine?.lastReadAt || mine.lastReadAt < conversation.lastMessageAt,
        preview: lastMessage && !lastMessage.hiddenAt ? lastMessage.body.slice(0, 120) : null,
        participants: conversation.participants.map((participant) =>
          toPersonView(participant.user),
        ),
      };
    }),
  };
}

export async function startConversation(viewer: Viewer, input: NewConversation) {
  const recipients = await resolveRecipients(viewer, input.recipientUsernames);
  const participantIds = [viewer.id, ...recipients.map((recipient) => recipient.id)];

  const conversation = await db.conversation.create({
    data: {
      subject: input.subject,
      participants: {
        create: participantIds.map((userId) => ({
          userId,
          lastReadAt: userId === viewer.id ? new Date() : null,
        })),
      },
      messages: { create: { senderId: viewer.id, body: input.body } },
    },
  });
  return { id: conversation.id };
}

export async function readConversation(conversationId: string, viewer: Viewer, cursor: unknown) {
  const conversation = await requireParticipation(conversationId, viewer);
  const rows = await db.message.findMany({
    where: { conversationId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: { sender: { include: { school: true } } },
    ...pageArgs(cursor),
  });
  await db.conversationParticipant.update({
    where: { conversationId_userId: { conversationId, userId: viewer.id } },
    data: { lastReadAt: new Date() },
  });

  const page = toPage(rows);
  return {
    id: conversation.id,
    subject: conversation.subject,
    participants: conversation.participants.map((participant) => toPersonView(participant.user)),
    nextCursor: page.nextCursor,
    messages: page.items.map((message) => ({
      id: message.id,
      body: message.hiddenAt ? null : message.body,
      isHidden: message.hiddenAt !== null,
      createdAt: message.createdAt,
      sender: toPersonView(message.sender),
      isMine: message.senderId === viewer.id,
    })),
  };
}

export async function sendMessage(conversationId: string, viewer: Viewer, body: string) {
  await requireParticipation(conversationId, viewer);
  const now = new Date();
  // Message and conversation ordering must stay consistent, so both writes happen together.
  await db.$transaction([
    db.message.create({ data: { conversationId, senderId: viewer.id, body, createdAt: now } }),
    db.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } }),
    db.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId: viewer.id } },
      data: { lastReadAt: now },
    }),
  ]);
}

async function requireParticipation(conversationId: string, viewer: Viewer) {
  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    include: participantInclude,
  });
  const isParticipant = conversation?.participants.some(
    (participant) => participant.userId === viewer.id,
  );
  // Conversations are private: non-participants get the same answer as for a missing one.
  if (!conversation || !isParticipant) throw notFound('Conversation');
  return conversation;
}

async function resolveRecipients(viewer: Viewer, usernames: string[]) {
  const wanted = [...new Set(usernames)];
  const found = await db.user.findMany({
    where: { username: { in: wanted }, status: 'ACTIVE', role: { not: 'CENTRAL_ADMIN' } },
  });
  const foundNames = new Set(found.map((user) => user.username));
  const missing = wanted.filter((username) => !foundNames.has(username));
  if (missing.length > 0) throw badRequest(`No active Axon user named: ${missing.join(', ')}`);

  const others = found.filter((user) => user.id !== viewer.id);
  if (others.length === 0) throw badRequest('Add at least one recipient other than yourself');
  return others;
}

function toPersonView(user: Prisma.UserGetPayload<{ include: { school: true } }>) {
  return {
    username: user.username,
    displayName: user.displayName,
    schoolName: user.school?.name ?? 'Axon',
  };
}
