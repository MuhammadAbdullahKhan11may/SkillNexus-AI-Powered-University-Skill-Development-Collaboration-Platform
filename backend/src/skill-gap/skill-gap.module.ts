import { Module } from '@nestjs/common';
import { CatalogueController } from '../catalogue/catalogue.controller';
import { CatalogueService } from '../catalogue/catalogue.service';
import { StudentSkillsController } from '../skills/student-skills.controller';
import { StudentSkillsService } from '../skills/student-skills.service';
import { SkillGapController } from './skill-gap.controller';
import { SkillGapService } from './skill-gap.service';

/** Phase 3.4: catalogue, the student's skills and skill-gap analysis. */
@Module({
  controllers: [CatalogueController, StudentSkillsController, SkillGapController],
  providers: [CatalogueService, StudentSkillsService, SkillGapService],
  exports: [CatalogueService, StudentSkillsService, SkillGapService],
})
export class SkillGapModule {}
