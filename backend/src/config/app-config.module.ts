import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppConfigService } from './app-config.service';
import { validateEnvironment } from './env.validation';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      // Tests supply their own environment and must not pick up a developer's .env.
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      // Fail fast at startup. The raw variables are returned unchanged so no
      // derived (or secret) values are copied into process.env under new names.
      validate: (raw) => {
        validateEnvironment(raw);
        return raw;
      },
    }),
  ],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
