import type { Board, Prisma } from '@prisma/client';
import { db } from '../db.js';
import { forbidden, notFound } from '../errors.js';
import { pageArgs, toPage } from '../pagination.js';
import {
  canModerate,
  canPostToBoard,
  canReadBoard,
  type BoardForAccess,
  type Viewer,
} from '../auth/policies.js';

const GLOBAL_BOARD_TITLE = 'Axon Commons';

export async function findGlobalBoard() {
  const existing = await db.board.findFirst({ where: { kind: 'GLOBAL' } });
  return existing ?? db.board.create({ data: { kind: 'GLOBAL' } });
}

export function findSchoolBoard(schoolId: string) {
  return db.board.upsert({ where: { schoolId }, update: {}, create: { kind: 'SCHOOL', schoolId } });
}

export function findPersonalBoard(ownerId: string) {
  return db.board.upsert({ where: { ownerId }, update: {}, create: { kind: 'PERSONAL', ownerId } });
}

/** Everything a client needs to render a board header, without its posts. */
export async function describeBoard(board: Board, viewer: Viewer) {
  const access = await loadAccess(board, viewer);
  const canRead = canReadBoard(viewer, access);
  return {
    id: board.id,
    kind: board.kind,
    title: await boardTitle(board),
    canRead,
    canPost: canRead && canPostToBoard(viewer, access),
    accessStatus: await viewerAccessStatus(board, viewer),
  };
}

export async function listPosts(boardId: string, viewer: Viewer, cursor: unknown) {
  const board = await requireReadableBoard(boardId, viewer);
  const rows = await db.post.findMany({
    where: { boardId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: { author: { include: { school: true } } },
    ...pageArgs(cursor),
  });
  const page = toPage(rows);
  return {
    nextCursor: page.nextCursor,
    posts: page.items.map((post) => toPostView(post, board, viewer)),
  };
}

export async function createPost(boardId: string, viewer: Viewer, body: string) {
  const board = await requireReadableBoard(boardId, viewer);
  const access = await loadAccess(board, viewer);
  if (!canPostToBoard(viewer, access)) throw forbidden('You cannot post on this board');

  const post = await db.post.create({
    data: { boardId, authorId: viewer.id, body },
    include: { author: { include: { school: true } } },
  });
  return toPostView(post, board, viewer);
}

export async function requireReadableBoard(boardId: string, viewer: Viewer) {
  const board = await db.board.findUnique({ where: { id: boardId } });
  // Unreadable boards look missing, so private boards cannot be probed.
  if (!board || !canReadBoard(viewer, await loadAccess(board, viewer))) throw notFound('Board');
  return board;
}

async function loadAccess(board: Board, viewer: Viewer): Promise<BoardForAccess> {
  if (board.kind !== 'PERSONAL' || !board.ownerId) {
    return {
      kind: board.kind,
      schoolId: board.schoolId,
      ownerId: board.ownerId,
      ownerSchoolId: null,
      isApprovedViewer: false,
    };
  }
  const [owner, grant] = await Promise.all([
    db.user.findUnique({ where: { id: board.ownerId }, select: { schoolId: true } }),
    db.boardAccess.findUnique({
      where: { boardId_userId: { boardId: board.id, userId: viewer.id } },
    }),
  ]);
  return {
    kind: board.kind,
    schoolId: null,
    ownerId: board.ownerId,
    ownerSchoolId: owner?.schoolId ?? null,
    isApprovedViewer: grant?.status === 'APPROVED',
  };
}

async function viewerAccessStatus(board: Board, viewer: Viewer) {
  if (board.kind !== 'PERSONAL' || board.ownerId === viewer.id) return null;
  const grant = await db.boardAccess.findUnique({
    where: { boardId_userId: { boardId: board.id, userId: viewer.id } },
  });
  return grant?.status ?? 'NONE';
}

async function boardTitle(board: Board): Promise<string> {
  if (board.kind === 'GLOBAL') return GLOBAL_BOARD_TITLE;
  if (board.schoolId) {
    const school = await db.school.findUniqueOrThrow({ where: { id: board.schoolId } });
    return school.name;
  }
  const owner = await db.user.findUniqueOrThrow({ where: { id: board.ownerId! } });
  return `${owner.displayName}'s board`;
}

type PostWithAuthor = Prisma.PostGetPayload<{ include: { author: { include: { school: true } } } }>;

function toPostView(post: PostWithAuthor, board: Board, viewer: Viewer) {
  const isHidden = post.hiddenAt !== null;
  return {
    id: post.id,
    // Hidden content is withheld from the response, not merely hidden in the UI.
    body: isHidden ? null : post.body,
    isHidden,
    createdAt: post.createdAt,
    author: {
      username: post.author.username,
      displayName: post.author.displayName,
      schoolName: post.author.school?.name ?? 'Axon',
    },
    isMine: post.authorId === viewer.id,
    canModerate: canModerate(viewer, {
      authorSchoolId: post.author.schoolId,
      boardSchoolId: board.schoolId,
    }),
  };
}
