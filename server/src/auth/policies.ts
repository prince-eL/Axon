import type { AccountStatus, BoardKind, Role } from '@prisma/client';

/** The signed-in user, as far as authorization decisions are concerned. */
export interface Viewer {
  id: string;
  role: Role;
  schoolId: string | null;
}

export interface BoardForAccess {
  kind: BoardKind;
  schoolId: string | null;
  ownerId: string | null;
  ownerSchoolId: string | null;
  isApprovedViewer: boolean;
}

export interface ContentForModeration {
  authorSchoolId: string | null;
  boardSchoolId: string | null;
}

export interface AccountForManagement {
  role: Role;
  schoolId: string | null;
}

const isCentralAdmin = (viewer: Viewer) => viewer.role === 'CENTRAL_ADMIN';
const isSchoolAdminOf = (viewer: Viewer, schoolId: string | null) =>
  viewer.role === 'SCHOOL_ADMIN' && schoolId !== null && viewer.schoolId === schoolId;

export function canReadBoard(viewer: Viewer, board: BoardForAccess): boolean {
  if (isCentralAdmin(viewer)) return true;

  switch (board.kind) {
    case 'GLOBAL':
      return true;
    case 'SCHOOL':
      return viewer.schoolId !== null && viewer.schoolId === board.schoolId;
    case 'PERSONAL': {
      const isOwner = viewer.id === board.ownerId;
      // Safeguarding: a school admin can always see their own students' personal boards.
      const isOwnersSchoolAdmin = isSchoolAdminOf(viewer, board.ownerSchoolId);
      return isOwner || board.isApprovedViewer || isOwnersSchoolAdmin;
    }
  }
}

export function canPostToBoard(viewer: Viewer, board: BoardForAccess): boolean {
  // The central admin oversees and moderates boards but does not take part in them.
  if (isCentralAdmin(viewer)) return false;

  switch (board.kind) {
    case 'GLOBAL':
      return true;
    case 'SCHOOL':
      return viewer.schoolId !== null && viewer.schoolId === board.schoolId;
    case 'PERSONAL':
      return viewer.id === board.ownerId;
  }
}

/** Central admins moderate everything; school admins moderate their own students and their own board. */
export function canModerate(viewer: Viewer, content: ContentForModeration): boolean {
  if (isCentralAdmin(viewer)) return true;
  return (
    isSchoolAdminOf(viewer, content.authorSchoolId) ||
    isSchoolAdminOf(viewer, content.boardSchoolId)
  );
}

/** Approving, rejecting, suspending and reinstating accounts. */
export function canManageAccount(viewer: Viewer, account: AccountForManagement): boolean {
  if (account.role === 'CENTRAL_ADMIN') return false;
  if (isCentralAdmin(viewer)) return true;
  return account.role === 'STUDENT' && isSchoolAdminOf(viewer, account.schoolId);
}

export const isActive = (status: AccountStatus) => status === 'ACTIVE';
