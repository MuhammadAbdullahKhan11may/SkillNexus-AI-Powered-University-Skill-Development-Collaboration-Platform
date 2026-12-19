import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export const JWT_ISSUER = 'skillnexus-api';
export const JWT_AUDIENCE = 'skillnexus-web';
export const ACCESS_TOKEN_TTL = '24h';

/**
 * Access-token claims. `ims` is the issue time in milliseconds: a token is
 * rejected when it was issued before the user's `tokensValidAfter`, which is
 * moved forward on password reset and deactivation (server-side revocation of
 * every earlier token without a deny-list).
 */
export interface AccessTokenPayload {
  sub: string;
  ims: number;
}

@Injectable()
export class TokenService {
  constructor(private readonly jwt: JwtService) {}

  issue(userId: string): Promise<string> {
    const payload: AccessTokenPayload = { sub: userId, ims: Date.now() };
    return this.jwt.signAsync(payload);
  }

  /** Returns the payload, or null for any invalid, expired or malformed token. */
  async verify(token: string): Promise<AccessTokenPayload | null> {
    try {
      const payload = await this.jwt.verifyAsync<Record<string, unknown>>(token);
      if (typeof payload.sub !== 'string' || typeof payload.ims !== 'number') return null;
      return { sub: payload.sub, ims: payload.ims };
    } catch {
      return null;
    }
  }
}
