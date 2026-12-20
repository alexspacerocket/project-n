import { Policy } from '@nestjs/authorization';
import type { AuthPrincipal } from '@project-n/shared';
import type { TransactionRecord } from '../database/schema.js';

@Policy()
export class TransactionPolicy {
  create(principal: AuthPrincipal | null) {
    return principal?.kind === 'user';
  }

  createFor(principal: AuthPrincipal, targetUserId: string) {
    return principal.kind === 'user' && principal.userId === targetUserId;
  }

  listOwn(principal: AuthPrincipal | null) {
    return principal?.kind === 'user';
  }

  readOwn(principal: AuthPrincipal, tx: TransactionRecord) {
    return principal.kind === 'user' && tx.userId === principal.userId;
  }
}
