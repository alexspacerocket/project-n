import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import type { AuthPrincipal } from '@project-n/shared';

@Injectable()
export class JwtBearerAuth extends JwtBearerProvider<AuthPrincipal> {
  constructor(registry: AuthenticationRegistry) {
    super();
    registry.registerProvider(this, { order: 0 });
  }

  validate({ sub }: JwtClaims): AuthPrincipal | null {
    return sub ? { kind: 'user', userId: sub } : null;
  }
}
