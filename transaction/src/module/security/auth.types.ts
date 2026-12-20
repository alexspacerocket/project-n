import type { AuthPrincipal } from '@project-n/shared';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthPrincipal;
    refreshTokens: false;
  }
}
