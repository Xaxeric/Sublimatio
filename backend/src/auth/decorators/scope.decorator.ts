import { SetMetadata } from '@nestjs/common';

export type ScopeRule = 'desktop' | 'mobile' | 'none';
export const SCOPE_KEY = 'auth:scope';

/**
 * Restrict a route to one token scope. `none` forbids the route for every
 * caller (used for PATCH/DELETE /payloads/:id, which no scope may use).
 */
export const Scope = (scope: ScopeRule) => SetMetadata(SCOPE_KEY, scope);
