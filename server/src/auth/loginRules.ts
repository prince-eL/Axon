import type { AccountStatus } from '@prisma/client';

export type LoginRejection = 'INVALID_CREDENTIALS' | 'PENDING_APPROVAL' | 'SUSPENDED' | 'REJECTED';

export type LoginDecision =
  { allowed: true } | { allowed: false; reason: LoginRejection; message: string };

const INVALID_CREDENTIALS_MESSAGE = 'Username, password or school passkey is incorrect';

const STATUS_REJECTIONS: Record<Exclude<AccountStatus, 'ACTIVE'>, LoginDecision> = {
  PENDING: {
    allowed: false,
    reason: 'PENDING_APPROVAL',
    message: 'Your account is waiting for approval by your school administrator',
  },
  SUSPENDED: {
    allowed: false,
    reason: 'SUSPENDED',
    message: 'Your account has been suspended. Please contact your school administrator',
  },
  REJECTED: {
    allowed: false,
    reason: 'REJECTED',
    message: 'Your registration was not approved. Please contact your school administrator',
  },
};

/**
 * Account status is only revealed once all three credentials are correct; otherwise every
 * failure looks the same, so the response cannot be used to discover usernames.
 */
export function decideLogin(
  accountStatus: AccountStatus | null,
  credentialsAreValid: boolean,
): LoginDecision {
  if (accountStatus === null || !credentialsAreValid) {
    return { allowed: false, reason: 'INVALID_CREDENTIALS', message: INVALID_CREDENTIALS_MESSAGE };
  }
  if (accountStatus === 'ACTIVE') return { allowed: true };
  return STATUS_REJECTIONS[accountStatus];
}
