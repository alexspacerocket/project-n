export type AuthPrincipal =
  | { kind: 'user'; userId: string }
  | { kind: 'internal'; service: string };
