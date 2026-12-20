import type { AuthPrincipal } from '@project-n/shared';
import { UserPolicy } from './user.policy.js';

describe('UserPolicy', () => {
  const policy = new UserPolicy();
  const internal: AuthPrincipal = { kind: 'internal', service: 'auth' };
  const userA: AuthPrincipal = { kind: 'user', userId: 'user-a' };

  it('allows internal services in before()', () => {
    expect(policy.before(internal)).toBe(true);
    expect(policy.before(userA)).toBeUndefined();
    expect(policy.before(null)).toBeUndefined();
  });

  it('restricts internalOnly and listUsers to internal services', () => {
    expect(policy.internalOnly(internal)).toBe(true);
    expect(policy.internalOnly(userA)).toBe(false);
    expect(policy.internalOnly(null)).toBe(false);
    expect(policy.listUsers(internal)).toBe(true);
    expect(policy.listUsers(userA)).toBe(false);
  });

  it('allows users to read, update, and delete only their own profile', () => {
    expect(policy.readOwn(userA, 'user-a')).toBe(true);
    expect(policy.readOwn(userA, 'user-b')).toBe(false);
    expect(policy.updateOwn(userA, 'user-a')).toBe(true);
    expect(policy.updateOwn(userA, 'user-b')).toBe(false);
    expect(policy.deleteOwn(userA, 'user-a')).toBe(true);
    expect(policy.deleteOwn(userA, 'user-b')).toBe(false);
  });
});
