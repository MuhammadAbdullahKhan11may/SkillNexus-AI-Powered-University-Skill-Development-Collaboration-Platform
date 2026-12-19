import { Body, Controller, Get, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard, type AuthenticatedUser } from '../auth/jwt-auth.guard';
import { SkillDto } from '../catalogue/catalogue.dto';
import { IdParamDto } from '../roadmaps/roadmap.dto';
import { CreateProjectDto, ProjectDto, ProjectListQueryDto, RecommendedProjectDto, RecommendedQueryDto } from './project.dto';
import { ProjectsService } from './projects.service';

export const TOTAL_COUNT_HEADER = 'X-Total-Count';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  /** Plain array (frontend contract); the total for pagination is in the X-Total-Count header. */
  @Get()
  @ApiOkResponse({ type: [ProjectDto] })
  @ApiHeader({ name: TOTAL_COUNT_HEADER, description: 'Total matching projects (response header)', required: false })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ProjectListQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ProjectDto[]> {
    const page = await this.projects.list(user.id, query);
    res.setHeader(TOTAL_COUNT_HEADER, String(page.total));
    return page.items;
  }

  @Get('recommended')
  @ApiOkResponse({ type: [RecommendedProjectDto] })
  recommended(@CurrentUser() user: AuthenticatedUser, @Query() query: RecommendedQueryDto): Promise<RecommendedProjectDto[]> {
    return this.projects.recommended(user.id, query.limit);
  }

  @Post()
  @ApiCreatedResponse({ type: ProjectDto })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProjectDto): Promise<ProjectDto> {
    return this.projects.create(user.id, dto);
  }

  @Get(':id')
  @ApiOkResponse({ type: ProjectDto })
  get(@Param() params: IdParamDto): Promise<ProjectDto> {
    return this.projects.get(params.id);
  }

  @Get(':id/skills')
  @ApiOkResponse({ type: [SkillDto] })
  skills(@Param() params: IdParamDto) {
    return this.projects.skills(params.id);
  }
}
