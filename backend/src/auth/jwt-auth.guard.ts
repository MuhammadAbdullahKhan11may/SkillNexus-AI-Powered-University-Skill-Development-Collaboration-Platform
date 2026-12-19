import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ApiException } from '../common/errors/api.exception';
import { PrismaService } from '../prisma/prisma.service';
import { TokenService } from './token.service';

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export type AuthenticatedRequest = Request & { user: AuthenticatedUser };

const INVALID = 'Could not validate credentials.';

/**
 * Bearer-token guard. Besides the signature and expiry it re-checks the
 * account on every request: deleted, deactivated and revoked (issued before
 * `tokensValidAfter`) tokens are rejected with 401.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw ApiException.unauthorized('Not authenticated.');

    const payload = await this.tokens.verify(token);
    if (!payload) throw ApiException.unauthorized(INVALID);

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, deactivatedAt: true, tokensValidAfter: true },
    });
    if (!user || user.deactivatedAt || payload.ims < user.tokensValidAfter.getTime()) {
      throw ApiException.unauthorized(INVALID);
    }

    request.user = { id: user.id, email: user.email };
    return true;
  }
}
