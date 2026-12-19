import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard, type AuthenticatedUser } from '../auth/jwt-auth.guard';
import { UpdateInterestsDto, UpdateProfileDto } from './profile.dto';
import { ProfileDto } from './profile.mapper';
import { ProfileService } from './profile.service';

/** Every route acts on the caller's own profile; no route accepts a user id. */
@ApiTags('profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get()
  @ApiOkResponse({ type: ProfileDto })
  get(@CurrentUser() user: AuthenticatedUser): Promise<ProfileDto> {
    return this.profiles.get(user.id);
  }

  @Put()
  @ApiOkResponse({ type: ProfileDto })
  update(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto): Promise<ProfileDto> {
    return this.profiles.update(user.id, dto);
  }

  @Put('interests')
  @ApiOkResponse({ type: ProfileDto })
  updateInterests(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateInterestsDto): Promise<ProfileDto> {
    return this.profiles.updateInterests(user.id, dto);
  }
}
