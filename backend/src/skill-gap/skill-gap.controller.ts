import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard, type AuthenticatedUser } from '../auth/jwt-auth.guard';
import { PaginationQueryDto, type Page } from '../common/pagination';
import { AnalyzeDto, GapHistoryPageDto, GapResultDto, UuidParamDto } from './skill-gap.dto';
import { SkillGapService } from './skill-gap.service';

@ApiTags('skill-gap')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('skill-gap')
export class SkillGapController {
  constructor(private readonly gaps: SkillGapService) {}

  /** Existing frontend contract: selects the career and runs a new analysis. */
  @Post('analyze')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GapResultDto })
  analyze(@CurrentUser() user: AuthenticatedUser, @Body() dto: AnalyzeDto): Promise<GapResultDto> {
    return this.gaps.analyze(user.id, dto.careerId);
  }

  @Get('latest')
  @ApiOkResponse({ type: GapResultDto, description: 'null when there is no current analysis' })
  latest(@CurrentUser() user: AuthenticatedUser): Promise<GapResultDto | null> {
    return this.gaps.latest(user.id);
  }

  @Get('history')
  @ApiOkResponse({ type: GapHistoryPageDto })
  history(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationQueryDto): Promise<Page<GapResultDto>> {
    return this.gaps.history(user.id, query);
  }

  @Get(':id')
  @ApiOkResponse({ type: GapResultDto })
  get(@CurrentUser() user: AuthenticatedUser, @Param() params: UuidParamDto): Promise<GapResultDto> {
    return this.gaps.getOwn(user.id, params.id);
  }
}
