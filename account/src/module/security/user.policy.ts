import { Policy, type PolicyBefore } from '@nestjs/authorization';
import type { AuthPrincipal } from '@project-n/shared';

@Policy()
export class UserPolicy implements PolicyBefore<AuthPrincipal> {
  before(principal: AuthPrincipal | null) {
    if (principal?.kind === 'internal') {
      return true;
    }
  }

  internalOnly(principal: AuthPrincipal | null) {
    return principal?.kind === 'internal';
  }

  listUsers(principal: AuthPrincipal | null) {
    return principal?.kind === 'internal';
  }

  readOwn(principal: AuthPrincipal | null, targetUserId: string) {
    return principal?.kind === 'user' && principal.userId === targetUserId;
  }

  updateOwn(principal: AuthPrincipal | null, targetUserId: string) {
    return principal?.kind === 'user' && principal.userId === targetUserId;
  }

  deleteOwn(principal: AuthPrincipal | null, targetUserId: string) {
    return principal?.kind === 'user' && principal.userId === targetUserId;
  }
}
