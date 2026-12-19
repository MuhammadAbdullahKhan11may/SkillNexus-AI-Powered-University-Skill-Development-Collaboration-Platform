import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { MatchingController } from './matching.controller';
import { MatchingService } from './matching.service';

/** Phase 3.7: teammate matching (shared skills only) and project collaboration opportunities. */
@Module({
  imports: [ProjectsModule],
  controllers: [MatchingController],
  providers: [MatchingService],
  exports: [MatchingService],
})
export class MatchingModule {}
