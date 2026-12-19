import { describe, expect, it } from 'vitest';
import {
  canManageAccount,
  canModerate,
  canPostToBoard,
  canReadBoard,
  type BoardForAccess,
  type Viewer,
} from './policies.js';

const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';

const student = (id: string, schoolId = SCHOOL_A): Viewer => ({ id, role: 'STUDENT', schoolId });
const schoolAdmin = (schoolId = SCHOOL_A): Viewer => ({
  id: `admin-${schoolId}`,
  role: 'SCHOOL_ADMIN',
  schoolId,
});
const centralAdmin: Viewer = { id: 'central', role: 'CENTRAL_ADMIN', schoolId: null };

const globalBoard: BoardForAccess = {
  kind: 'GLOBAL',
  schoolId: null,
  ownerId: null,
  ownerSchoolId: null,
  isApprovedViewer: false,
};
const schoolBoard = (schoolId: string): BoardForAccess => ({
  ...globalBoard,
  kind: 'SCHOOL',
  schoolId,
});
const personalBoard = (
  ownerId: string,
  overrides: Partial<BoardForAccess> = {},
): BoardForAccess => ({
  ...globalBoard,
  kind: 'PERSONAL',
  ownerId,
  ownerSchoolId: SCHOOL_A,
  ...overrides,
});

describe('school boards', () => {
  it('are readable and writable by members of that school only', () => {
    expect(canReadBoard(student('s1', SCHOOL_A), schoolBoard(SCHOOL_A))).toBe(true);
    expect(canPostToBoard(student('s1', SCHOOL_A), schoolBoard(SCHOOL_A))).toBe(true);
    expect(canReadBoard(student('s2', SCHOOL_B), schoolBoard(SCHOOL_A))).toBe(false);
    expect(canPostToBoard(student('s2', SCHOOL_B), schoolBoard(SCHOOL_A))).toBe(false);
    expect(canReadBoard(schoolAdmin(SCHOOL_B), schoolBoard(SCHOOL_A))).toBe(false);
  });

  it('can be read but not posted to by the central admin', () => {
    expect(canReadBoard(centralAdmin, schoolBoard(SCHOOL_A))).toBe(true);
    expect(canPostToBoard(centralAdmin, schoolBoard(SCHOOL_A))).toBe(false);
  });
});

describe('personal boards', () => {
  const board = personalBoard('owner');

  it('are hidden from other students until the owner approves them', () => {
    expect(canReadBoard(student('stranger', SCHOOL_B), board)).toBe(false);
    expect(
      canReadBoard(student('friend', SCHOOL_B), personalBoard('owner', { isApprovedViewer: true })),
    ).toBe(true);
  });

  it('only accept posts from the owner, even from approved viewers', () => {
    expect(canPostToBoard(student('owner'), board)).toBe(true);
    expect(
      canPostToBoard(student('friend'), personalBoard('owner', { isApprovedViewer: true })),
    ).toBe(false);
  });

  it("are visible to the owner's school admin for safeguarding, but not to other schools' admins", () => {
    expect(canReadBoard(schoolAdmin(SCHOOL_A), board)).toBe(true);
    expect(canReadBoard(schoolAdmin(SCHOOL_B), board)).toBe(false);
  });
});

describe('canModerate', () => {
  it('lets a school admin moderate their own students anywhere and their own board', () => {
    expect(
      canModerate(schoolAdmin(SCHOOL_A), { authorSchoolId: SCHOOL_A, boardSchoolId: null }),
    ).toBe(true);
    expect(
      canModerate(schoolAdmin(SCHOOL_A), { authorSchoolId: SCHOOL_B, boardSchoolId: SCHOOL_A }),
    ).toBe(true);
  });

  it("stops a school admin moderating another school's students on shared boards", () => {
    expect(
      canModerate(schoolAdmin(SCHOOL_A), { authorSchoolId: SCHOOL_B, boardSchoolId: null }),
    ).toBe(false);
  });

  it('never lets a student moderate, and always lets the central admin', () => {
    expect(canModerate(student('s1'), { authorSchoolId: SCHOOL_A, boardSchoolId: SCHOOL_A })).toBe(
      false,
    );
    expect(canModerate(centralAdmin, { authorSchoolId: SCHOOL_B, boardSchoolId: null })).toBe(true);
  });

  it('does not treat a school admin with no school as matching content with no school', () => {
    const detachedAdmin: Viewer = { id: 'x', role: 'SCHOOL_ADMIN', schoolId: null };
    expect(canModerate(detachedAdmin, { authorSchoolId: null, boardSchoolId: null })).toBe(false);
  });
});

describe('canManageAccount', () => {
  it("lets a school admin manage only their own school's students", () => {
    expect(canManageAccount(schoolAdmin(SCHOOL_A), { role: 'STUDENT', schoolId: SCHOOL_A })).toBe(
      true,
    );
    expect(canManageAccount(schoolAdmin(SCHOOL_A), { role: 'STUDENT', schoolId: SCHOOL_B })).toBe(
      false,
    );
    expect(
      canManageAccount(schoolAdmin(SCHOOL_A), { role: 'SCHOOL_ADMIN', schoolId: SCHOOL_A }),
    ).toBe(false);
  });

  it('lets the central admin manage school admins but nobody manage a central admin', () => {
    expect(canManageAccount(centralAdmin, { role: 'SCHOOL_ADMIN', schoolId: SCHOOL_A })).toBe(true);
    expect(canManageAccount(centralAdmin, { role: 'CENTRAL_ADMIN', schoolId: null })).toBe(false);
  });

  it('never lets a student manage accounts', () => {
    expect(canManageAccount(student('s1'), { role: 'STUDENT', schoolId: SCHOOL_A })).toBe(false);
  });
});

describe('global board', () => {
  it('is open to every signed-in user', () => {
    expect(canReadBoard(student('s1', SCHOOL_B), globalBoard)).toBe(true);
    expect(canPostToBoard(student('s1', SCHOOL_B), globalBoard)).toBe(true);
  });
});
