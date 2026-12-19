import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppConfigService } from '../config/app-config.service';
import { ProfileController } from '../profile/profile.controller';
import { ProfileService } from '../profile/profile.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { LoggingPasswordResetMailer, PASSWORD_RESET_MAILER } from './password-reset.mailer';
import { PasswordService } from './password.service';
import { ACCESS_TOKEN_TTL, JWT_AUDIENCE, JWT_ISSUER, TokenService } from './token.service';

/**
 * Authentication, account lifecycle and the student's own profile. Global so
 * feature modules can use JwtAuthGuard and ProfileService without re-importing.
 */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        secret: config.jwtSecret,
        signOptions: { algorithm: 'HS256', expiresIn: ACCESS_TOKEN_TTL, issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
        verifyOptions: { algorithms: ['HS256'], issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
      }),
    }),
  ],
  controllers: [AuthController, ProfileController],
  providers: [
    AuthService,
    PasswordService,
    TokenService,
    JwtAuthGuard,
    ProfileService,
    { provide: PASSWORD_RESET_MAILER, useClass: LoggingPasswordResetMailer },
  ],
  exports: [JwtAuthGuard, TokenService, ProfileService],
})
export class AuthModule {}
