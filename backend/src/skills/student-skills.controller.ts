import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard, type AuthenticatedUser } from '../auth/jwt-auth.guard';
import { SkillIdParamDto } from '../catalogue/catalogue.dto';
import { ProfileDto } from '../profile/profile.mapper';
import { ProfileService } from '../profile/profile.service';
import { LevelDto, ReplaceSkillsDto, SkillEntryDto, StudentSkillDto } from './student-skills.dto';
import { StudentSkillsService } from './student-skills.service';

/** The caller's own skills only; the user id always comes from the verified token. */
@ApiTags('profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profile/skills')
export class StudentSkillsController {
  constructor(
    private readonly skills: StudentSkillsService,
    private readonly profiles: ProfileService,
  ) {}

  @Get()
  @ApiOkResponse({ type: [StudentSkillDto] })
  list(@CurrentUser() user: AuthenticatedUser): Promise<StudentSkillDto[]> {
    return this.skills.list(user.id);
  }

  /** Existing frontend contract: replace the whole list, respond with the profile. */
  @Put()
  @ApiOkResponse({ type: ProfileDto })
  async replace(@CurrentUser() user: AuthenticatedUser, @Body() dto: ReplaceSkillsDto): Promise<ProfileDto> {
    await this.skills.replace(user.id, dto);
    return this.profiles.get(user.id);
  }

  @Post()
  @ApiCreatedResponse({ type: [StudentSkillDto] })
  add(@CurrentUser() user: AuthenticatedUser, @Body() dto: SkillEntryDto): Promise<StudentSkillDto[]> {
    return this.skills.add(user.id, dto);
  }

  @Patch(':skillId')
  @ApiOkResponse({ type: [StudentSkillDto] })
  update(@CurrentUser() user: AuthenticatedUser, @Param() params: SkillIdParamDto, @Body() dto: LevelDto): Promise<StudentSkillDto[]> {
    return this.skills.updateLevel(user.id, params.skillId, dto.level);
  }

  @Delete(':skillId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  remove(@CurrentUser() user: AuthenticatedUser, @Param() params: SkillIdParamDto): Promise<void> {
    return this.skills.remove(user.id, params.skillId);
  }
}
