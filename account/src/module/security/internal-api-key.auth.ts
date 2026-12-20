import * as crypto from 'node:crypto';
import {
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import { type ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthPrincipal } from '@project-n/shared';

@Injectable()
export class InternalApiKeyAuth extends AuthenticationProvider<AuthPrincipal> {
  constructor(
    private readonly config: ConfigService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 1 });
  }

  authenticate(context: ExecutionContext) {
    const provided = this.header(context, 'x-internal-api-key');
    if (!provided) {
      return null;
    }

    const expected = this.config.getOrThrow<string>('INTERNAL_API_KEY');
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AuthenticationError('Invalid internal API key');
    }

    return { user: { kind: 'internal' as const, service: 'internal' } };
  }

  challenge(): string {
    return 'ApiKey realm="internal"';
  }
}
