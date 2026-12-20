import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { getJwtSecret } from '../jwt-secret';

export interface JwtPayload {
  sub: string;
  email?: string;
  name?: string;
  scope?: 'desktop' | 'mobile';
  pairing?: boolean;
  sessionCode?: string;
}

export interface AuthenticatedRequestUser {
  id: string;
  email?: string;
  name?: string;
  scope: 'desktop' | 'mobile';
  pairing?: boolean;
  sessionCode?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(),
    });
  }

  /**
   * Pairing tokens carry no user: they are valid while their pairing session
   * exists and has not expired. Normal tokens are checked against the user row.
   */
  async validate(payload: JwtPayload): Promise<AuthenticatedRequestUser> {
    if (payload.pairing) {
      if (!payload.sessionCode) throw new UnauthorizedException();
      const session = await this.prisma.pairingSession.findUnique({
        where: { code: payload.sessionCode },
      });
      if (!session) throw new UnauthorizedException();
      // A session that never connected must still be inside its 10 minute
      // window. Once paired, the 2 hour token lifetime governs.
      if (!session.connectedAt && session.expiresAt.getTime() <= Date.now()) {
        throw new UnauthorizedException();
      }
      return {
        id: payload.sub,
        scope: 'mobile',
        pairing: true,
        sessionCode: payload.sessionCode,
      };
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user) {
      throw new UnauthorizedException();
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      scope: payload.scope === 'mobile' ? 'mobile' : 'desktop',
    };
  }
}
