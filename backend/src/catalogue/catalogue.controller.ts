import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Page } from '../common/pagination';
import {
  CareerDto,
  CareerIdParamDto,
  CareerQueryDto,
  SkillDetailDto,
  SkillIdParamDto,
  SkillPageDto,
  SkillSearchQueryDto,
  type SkillDto,
} from './catalogue.dto';
import { CatalogueService } from './catalogue.service';

/** Public, read-only catalogue: contains no user data. */
@ApiTags('catalogue')
@Controller()
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get('skills')
  @ApiOkResponse({ type: SkillPageDto })
  listSkills(@Query() query: SkillSearchQueryDto): Promise<Page<SkillDto>> {
    return this.catalogue.listSkills(query);
  }

  @Get('skills/:skillId')
  @ApiOkResponse({ type: SkillDetailDto })
  getSkill(@Param() params: SkillIdParamDto): Promise<SkillDetailDto> {
    return this.catalogue.getSkill(params.skillId);
  }

  @Get('interests')
  @ApiOkResponse({ type: [String] })
  listInterests(): Promise<string[]> {
    return this.catalogue.listInterests();
  }

  @Get('careers')
  @ApiOkResponse({ type: [CareerDto] })
  listCareers(@Query() query: CareerQueryDto): Promise<CareerDto[]> {
    return this.catalogue.listCareers(query);
  }

  @Get('careers/:careerId')
  @ApiOkResponse({ type: CareerDto })
  getCareer(@Param() params: CareerIdParamDto): Promise<CareerDto> {
    return this.catalogue.getCareer(params.careerId);
  }
}
