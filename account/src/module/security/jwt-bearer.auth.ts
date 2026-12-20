import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import type { AuthPrincipal } from '@project-n/shared';
import { UserRepository } from '../user/user.repository.js';

@Injectable()
export class JwtBearerAuth extends JwtBearerProvider<AuthPrincipal> {
  constructor(
    private readonly userRepository: UserRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 0 });
  }

  async validate({ sub }: JwtClaims): Promise<AuthPrincipal | null> {
    if (!sub) {
      return null;
    }

    const user = await this.userRepository.findById(sub);
    if (!user || user.isDeleted) {
      return null;
    }

    return { kind: 'user', userId: user.userId };
  }
}
