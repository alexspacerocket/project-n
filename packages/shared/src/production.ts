import { ConsoleLogger } from '@nestjs/common';
import type { AuthPrincipal } from './auth.js';

export const SENSITIVE_LOG_FIELDS = [
  'password',
  'passwordHash',
  'passwordSalt',
  'authorization',
  'x-internal-api-key',
  'refreshToken',
  'accessToken',
];

export const createAppLogger = (context?: string): ConsoleLogger =>
  new ConsoleLogger({
    context,
    json: true,
    logLevels: ['log', 'warn', 'error', 'fatal'],
    redact: SENSITIVE_LOG_FIELDS,
  });

export const getThrottleTracker = (req: Record<string, unknown>): string => {
  const user = req.user as AuthPrincipal | undefined;

  if (user?.kind === 'user') {
    return `user:${user.userId}`;
  }

  if (user?.kind === 'internal') {
    return `internal:${user.service}`;
  }

  const ip = typeof req.ip === 'string' && req.ip.length > 0 ? req.ip : 'unknown';
  return `ip:${ip}`;
};

export interface KeepAliveServer {
  keepAliveTimeout: number;
  headersTimeout: number;
}

export const configureHttpServerTimeouts = (server: KeepAliveServer): void => {
  // Longer than common load balancer idle timeouts (e.g. AWS ALB: 60 s); Node defaults to 5 s.
  server.keepAliveTimeout = 65_000;
  // Must stay above keepAliveTimeout to avoid premature header close races.
  server.headersTimeout = 66_000;
};
