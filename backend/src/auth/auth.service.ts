import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ApiException } from '../common/errors/api.exception';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProfileService } from '../profile/profile.service';
import type { SessionDto } from '../profile/profile.mapper';
import type {
  DeactivateDto,
  LoginDto,
  PasswordResetConfirmDto,
  PasswordResetRequestDto,
  ReactivateDto,
  RegisterDto,
} from './auth.dto';
import { PASSWORD_RESET_MAILER, type PasswordResetMailer } from './password-reset.mailer';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
/** A new reset e-mail is not sent while one issued less than this long ago is still usable. */
export const RESET_REQUEST_COOLDOWN_MS = 60 * 1000;
export const RESET_REQUEST_MESSAGE = 'If an account exists for that email, a password reset link has been sent.';

const INVALID_CREDENTIALS = 'Incorrect email or password.';
const INVALID_RESET = 'This reset link is invalid or has expired.';

export const hashResetToken = (token: string): string => createHash('sha256').update(token, 'utf8').digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly profiles: ProfileService,
    private readonly config: AppConfigService,
    @Inject(PASSWORD_RESET_MAILER) private readonly mailer: PasswordResetMailer,
  ) {}

  /** Creates the account and its student profile atomically, then signs the student in. */
  async register(dto: RegisterDto): Promise<SessionDto> {
    const emailTaken = () => ApiException.field(409, ['body', 'email'], 'An account with this email already exists.');
    if (await this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true } })) throw emailTaken();

    const passwordHash = await this.passwords.hash(dto.password);
    try {
      const user = await this.prisma.user.create({
        data: { email: dto.email, passwordHash, tokensValidAfter: new Date(), profile: { create: { name: dto.name } } },
        select: { id: true },
      });
      return this.session(user.id);
    } catch (error) {
      // Concurrent registration with the same e-mail loses the unique-index race.
      if ((error as { code?: string }).code === 'P2002') throw emailTaken();
      throw error;
    }
  }

  /** Deactivated accounts are refused (403) and are never reactivated by a normal login. */
  async login(dto: LoginDto): Promise<SessionDto> {
    const user = await this.verifyCredentials(dto.email, dto.password);
    if (user.deactivatedAt) {
      throw ApiException.forbidden('This account is deactivated. Reactivate it to sign in again.');
    }
    return this.session(user.id);
  }

  /** Separate, explicit reactivation: re-proves the password, clears the deactivation, keeps all data. */
  async reactivate(dto: ReactivateDto): Promise<SessionDto> {
    const user = await this.verifyCredentials(dto.email, dto.password);
    if (!user.deactivatedAt) throw ApiException.conflict('This account is already active. Sign in instead.');
    await this.prisma.user.update({ where: { id: user.id }, data: { deactivatedAt: null, tokensValidAfter: new Date() } });
    return this.session(user.id);
  }

  /** Reversible: data is preserved; every existing token is revoked immediately. */
  async deactivate(userId: string, dto: DeactivateDto): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
    if (!(await this.passwords.verify(dto.password, user.passwordHash))) {
      throw ApiException.field(403, ['body', 'password'], 'Incorrect password.');
    }
    const now = new Date();
    await this.prisma.user.update({ where: { id: userId }, data: { deactivatedAt: now, tokensValidAfter: now } });
  }

  /**
   * Always answers the same way, whether or not the e-mail exists. Only the
   * SHA-256 hash of the 256-bit token is stored; earlier unused tokens are
   * revoked so only the newest link works.
   */
  async requestPasswordReset(dto: PasswordResetRequestDto): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true, email: true } });
    if (!user) return;

    const now = new Date();
    const recent = await this.prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        usedAt: null,
        expiresAt: { gt: now },
        createdAt: { gt: new Date(now.getTime() - RESET_REQUEST_COOLDOWN_MS) },
      },
      select: { id: true },
    });
    if (recent) return;

    const token = randomBytes(32).toString('base64url');
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } }),
      this.prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hashResetToken(token), createdAt: now, expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS) },
      }),
    ]);
    const resetUrl = `${this.config.corsOrigins[0]}/reset-password?token=${encodeURIComponent(token)}`;
    await this.mailer.sendPasswordReset(user.email, resetUrl);
  }

  /** Single use and time-limited; a successful reset revokes every existing access token. */
  async confirmPasswordReset(dto: PasswordResetConfirmDto): Promise<void> {
    const invalid = () => ApiException.field(400, ['body', 'token'], INVALID_RESET);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashResetToken(dto.token) },
      select: { id: true, userId: true, usedAt: true, expiresAt: true },
    });
    const now = new Date();
    if (!record || record.usedAt || record.expiresAt <= now) throw invalid();

    const passwordHash = await this.passwords.hash(dto.password);
    await this.prisma.$transaction(async (tx) => {
      // Conditional claim: of two concurrent requests with the same token, only one succeeds.
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) throw invalid();
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash, tokensValidAfter: now } });
    });
  }

  private async verifyCredentials(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true, deactivatedAt: true },
    });
    if (!(await this.passwords.verify(password, user?.passwordHash))) throw ApiException.unauthorized(INVALID_CREDENTIALS);
    return user!;
  }

  private async session(userId: string): Promise<SessionDto> {
    const [accessToken, user] = await Promise.all([this.tokens.issue(userId), this.profiles.get(userId)]);
    return { access_token: accessToken, token_type: 'bearer', user };
  }
}
