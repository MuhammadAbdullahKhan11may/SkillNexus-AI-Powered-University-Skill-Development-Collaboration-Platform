import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard, type AuthenticatedUser } from '../auth/jwt-auth.guard';
import type { Page } from '../common/pagination';
import {
  CreateRoadmapDto,
  IdParamDto,
  ReorderStepsDto,
  ResourceDto,
  ResourceInputDto,
  RoadmapDto,
  RoadmapListQueryDto,
  RoadmapPageDto,
  StepDto,
  StepIdParamDto,
  StepInputDto,
  UpdateResourceDto,
  UpdateStepDto,
} from './roadmap.dto';
import { RoadmapsService } from './roadmaps.service';

/** All routes are scoped to the caller's own roadmaps; foreign ids answer 404. */
@ApiTags('roadmaps')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('roadmaps')
export class RoadmapsController {
  constructor(private readonly roadmaps: RoadmapsService) {}

  @Get('latest')
  @ApiOkResponse({ type: RoadmapDto, description: 'The active roadmap, or null' })
  latest(@CurrentUser() user: AuthenticatedUser): Promise<RoadmapDto | null> {
    return this.roadmaps.active(user.id);
  }

  @Post('generate')
  @ApiCreatedResponse({ type: RoadmapDto, description: '503 (retryable) when AI generation is unavailable or fails' })
  generate(@CurrentUser() user: AuthenticatedUser): Promise<RoadmapDto> {
    return this.roadmaps.generate(user.id);
  }

  @Post()
  @ApiCreatedResponse({ type: RoadmapDto })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRoadmapDto): Promise<RoadmapDto> {
    return this.roadmaps.create(user.id, dto);
  }

  @Get()
  @ApiOkResponse({ type: RoadmapPageDto })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: RoadmapListQueryDto): Promise<Page<RoadmapDto>> {
    return this.roadmaps.list(user.id, query);
  }

  @Get('archived')
  @ApiOkResponse({ type: RoadmapPageDto })
  archived(@CurrentUser() user: AuthenticatedUser, @Query() query: RoadmapListQueryDto): Promise<Page<RoadmapDto>> {
    return this.roadmaps.list(user.id, { ...query, status: 'archived' });
  }

  @Patch('steps/:id')
  @ApiOkResponse({ type: RoadmapDto })
  updateStep(@CurrentUser() user: AuthenticatedUser, @Param() params: IdParamDto, @Body() dto: UpdateStepDto): Promise<RoadmapDto> {
    return this.roadmaps.updateStep(user.id, params.id, dto);
  }

  @Get('steps/:stepId/resources')
  @ApiOkResponse({ type: [ResourceDto] })
  resources(@CurrentUser() user: AuthenticatedUser, @Param() params: StepIdParamDto) {
    return this.roadmaps.resources(user.id, params.stepId);
  }

  @Post('steps/:stepId/resources')
  @ApiCreatedResponse({ type: RoadmapDto })
  addResource(@CurrentUser() user: AuthenticatedUser, @Param() params: StepIdParamDto, @Body() dto: ResourceInputDto): Promise<RoadmapDto> {
    return this.roadmaps.addResource(user.id, params.stepId, dto);
  }

  @Patch('resources/:id')
  @ApiOkResponse({ type: RoadmapDto })
  updateResource(@CurrentUser() user: AuthenticatedUser, @Param() params: IdParamDto, @Body() dto: UpdateResourceDto): Promise<RoadmapDto> {
    return this.roadmaps.updateResource(user.id, params.id, dto);
  }

  @Delete('resources/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  removeResource(@CurrentUser() user: AuthenticatedUser, @Param() params: IdParamDto): Promise<void> {
    return this.roadmaps.removeResource(user.id, params.id);
  }

  @Get(':id')
  @ApiOkResponse({ type: RoadmapDto })
  get(@CurrentUser() user: AuthenticatedUser, @Param() params: IdParamDto): Promise<RoadmapDto> {
    return this.roadmaps.getOwn(user.id, params.id);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: RoadmapDto })
  archive(@CurrentUser() user: AuthenticatedUser, @Param() params: IdParamDto): Promise<RoadmapDto> {
    return this.roadmaps.archive(user.id, params.id);
  }

  @Get(':id/steps')
  @ApiOkResponse({ type: [StepDto] })
  steps(@CurrentUser() user: AuthenticatedUser, @Param() params: IdParamDto): Promise<StepDto[]> {
    return this.roadmaps.steps(user.id, params.id);
  }

  @Post(':id/steps')
  @ApiCreatedResponse({ type: RoadmapDto })
  addStep(@CurrentUser() user: AuthenticatedUser, @Param() params: IdParamDto, @Body() dto: StepInputDto): Promise<RoadmapDto> {
    return this.roadmaps.addStep(user.id, params.id, dto);
  }

  @Put(':id/steps/order')
  @ApiOkResponse({ type: RoadmapDto })
  reorder(@CurrentUser() user: AuthenticatedUser, @Param() params: IdParamDto, @Body() dto: ReorderStepsDto): Promise<RoadmapDto> {
    return this.roadmaps.reorderSteps(user.id, params.id, dto);
  }
}
