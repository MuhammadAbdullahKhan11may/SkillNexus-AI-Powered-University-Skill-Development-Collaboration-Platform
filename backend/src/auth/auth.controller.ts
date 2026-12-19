import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiAcceptedResponse, ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ProfileDto, SessionDto } from '../profile/profile.mapper';
import { ProfileService } from '../profile/profile.service';
import {
  DeactivateDto,
  LoginDto,
  MessageDto,
  PasswordResetConfirmDto,
  PasswordResetRequestDto,
  ReactivateDto,
  RegisterDto,
} from './auth.dto';
import { AuthService, RESET_REQUEST_MESSAGE } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { JwtAuthGuard, type AuthenticatedUser } from './jwt-auth.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly profiles: ProfileService,
  ) {}

  @Post('register')
  @ApiCreatedResponse({ type: SessionDto })
  register(@Body() dto: RegisterDto): Promise<SessionDto> {
    return this.auth.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SessionDto })
  login(@Body() dto: LoginDto): Promise<SessionDto> {
    return this.auth.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOkResponse({ type: ProfileDto })
  me(@CurrentUser() user: AuthenticatedUser): Promise<ProfileDto> {
    return this.profiles.get(user.id);
  }

  /**
   * Stateless JWTs: logout is completed by the client discarding its token
   * (approved MVP behaviour, no refresh tokens). The endpoint validates the
   * token so clients get a uniform 204/401 contract.
   */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiNoContentResponse()
  logout(): void {}

  @Post('deactivate')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiNoContentResponse({ description: 'Account deactivated; all tokens revoked; data preserved.' })
  deactivate(@CurrentUser() user: AuthenticatedUser, @Body() dto: DeactivateDto): Promise<void> {
    return this.auth.deactivate(user.id, dto);
  }

  @Post('reactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SessionDto })
  reactivate(@Body() dto: ReactivateDto): Promise<SessionDto> {
    return this.auth.reactivate(dto);
  }

  @Post('password-reset/request')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: MessageDto })
  async requestPasswordReset(@Body() dto: PasswordResetRequestDto): Promise<MessageDto> {
    await this.auth.requestPasswordReset(dto);
    return { message: RESET_REQUEST_MESSAGE };
  }

  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  async confirmPasswordReset(@Body() dto: PasswordResetConfirmDto): Promise<MessageDto> {
    await this.auth.confirmPasswordReset(dto);
    return { message: 'Your password has been reset. Sign in with your new password.' };
  }
}
