import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { API_PREFIX, configureApp, SWAGGER_PATH } from './app.setup';
import { AppConfigService } from './config/app-config.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  configureApp(app);
  app.enableShutdownHooks();

  const config = app.get(AppConfigService);
  await app.listen(config.port);

  const logger = new Logger('Bootstrap');
  logger.log(`SkillNexus API listening on port ${config.port} (prefix /${API_PREFIX}, env ${config.nodeEnv})`);
  if (config.swaggerEnabled) logger.log(`Swagger UI available at /${SWAGGER_PATH}`);
}

void bootstrap();
