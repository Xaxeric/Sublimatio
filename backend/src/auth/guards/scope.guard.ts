import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequestUser } from '../strategies/jwt.strategy';
import { SCOPE_KEY, ScopeRule } from '../decorators/scope.decorator';

/** Enforces @Scope() against the scope JwtStrategy attached to req.user. */
@Injectable()
export class ScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<ScopeRule | undefined>(
      SCOPE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required) return true;

    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedRequestUser }>();
    if (required === 'none') {
      throw new ForbiddenException('Operasi ini tidak diizinkan.');
    }
    if (request.user?.scope !== required) {
      throw new ForbiddenException(
        `Endpoint ini hanya untuk sesi ${required}.`,
      );
    }
    return true;
  }
}
