import { describe, expect, it } from 'vitest';
import { decideLogin } from './loginRules.js';

describe('decideLogin', () => {
  it('allows an active account with valid credentials', () => {
    expect(decideLogin('ACTIVE', true)).toEqual({ allowed: true });
  });

  it('gives the same generic answer for an unknown user and for wrong credentials', () => {
    const unknownUser = decideLogin(null, false);
    const wrongCredentials = decideLogin('ACTIVE', false);
    expect(unknownUser).toEqual(wrongCredentials);
    expect(unknownUser).toMatchObject({ allowed: false, reason: 'INVALID_CREDENTIALS' });
  });

  it.each(['PENDING', 'SUSPENDED', 'REJECTED'] as const)(
    'does not reveal that an account is %s unless the credentials are correct',
    (status) => {
      expect(decideLogin(status, false)).toMatchObject({ reason: 'INVALID_CREDENTIALS' });
    },
  );

  it.each([
    ['PENDING', 'PENDING_APPROVAL'],
    ['SUSPENDED', 'SUSPENDED'],
    ['REJECTED', 'REJECTED'],
  ] as const)('blocks a %s account with correct credentials', (status, reason) => {
    expect(decideLogin(status, true)).toMatchObject({ allowed: false, reason });
  });
});
