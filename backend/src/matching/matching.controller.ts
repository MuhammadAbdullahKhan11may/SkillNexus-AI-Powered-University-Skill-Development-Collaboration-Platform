import { Controller, Get, Param, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard, type AuthenticatedUser } from '../auth/jwt-auth.guard';
import { RecommendedProjectDto, RecommendedQueryDto } from '../projects/project.dto';
import { TOTAL_COUNT_HEADER } from '../projects/projects.controller';
import { ProjectsService } from '../projects/projects.service';
import { MatchDto, MatchQueryDto, StudentIdParamDto } from './matching.dto';
import { MatchingService } from './matching.service';

@ApiTags('matching')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('matches')
export class MatchingController {
  constructor(
    private readonly matching: MatchingService,
    private readonly projects: ProjectsService,
  ) {}

  /** Plain array (frontend contract), default 10; total in X-Total-Count. */
  @Get()
  @ApiOkResponse({ type: [MatchDto] })
  @ApiHeader({ name: TOTAL_COUNT_HEADER, description: 'Total matching students (response header)', required: false })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: MatchQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MatchDto[]> {
    const page = await this.matching.recommend(user.id, query);
    res.setHeader(TOTAL_COUNT_HEADER, String(page.total));
    return page.items;
  }

  /** Collaboration opportunities based on project skill requirements (same as /projects/recommended). */
  @Get('projects')
  @ApiOkResponse({ type: [RecommendedProjectDto] })
  projectOpportunities(@CurrentUser() user: AuthenticatedUser, @Query() query: RecommendedQueryDto): Promise<RecommendedProjectDto[]> {
    return this.projects.recommended(user.id, query.limit);
  }

  @Get(':userId')
  @ApiOkResponse({ type: MatchDto })
  details(@CurrentUser() user: AuthenticatedUser, @Param() params: StudentIdParamDto): Promise<MatchDto> {
    return this.matching.details(user.id, params.userId);
  }
}
