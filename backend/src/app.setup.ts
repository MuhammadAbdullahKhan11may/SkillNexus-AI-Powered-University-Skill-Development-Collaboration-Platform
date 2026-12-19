import type { NestExpressApplication } from '@nestjs/platform-express';
import { json, type NextFunction, type Request, type Response } from 'express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { bodyParserErrorHandler } from './common/errors/body-parser-error.handler';
import { ApiExceptionFilter } from './common/errors/api-exception.filter';
import { ApiValidationPipe } from './common/validation/api-validation.pipe';
import { AppConfigService } from './config/app-config.service';
import { PROFILE_JSON_BODY_LIMIT } from './profile/avatar';

export const API_PREFIX = 'api';
export const SWAGGER_PATH = `${API_PREFIX}/docs`;
/** Default JSON body limit. Larger limits (e.g. avatar upload) are opted into per route later. */
export const JSON_BODY_LIMIT = '100kb';

/**
 * Applies all cross-cutting HTTP configuration. Shared by `main.ts` and the
 * e2e tests so tests exercise exactly the production pipeline.
 *
 * The app must be created with `{ bodyParser: false }` so the JSON parser and
 * its error handler are registered here, in order, before the routes.
 */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(AppConfigService);

  app.disable('x-powered-by');
  app.setGlobalPrefix(API_PREFIX);

  // Nest only handles unknown routes under the global prefix; without this,
  // Express would answer other paths with its default HTML 404 page.
  const prefixPath = `/${API_PREFIX}`;
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === prefixPath || req.path.startsWith(`${prefixPath}/`)) {
      next();
      return;
    }
    res.status(404).json({ detail: `Cannot ${req.method} ${req.path}` });
  });

  // strict: false accepts any JSON value; a well-formed but non-object body
  // then fails validation with a FastAPI-style 422 instead of a parse error.
  // /api/profile carries Base64 avatars (max 10 MB decoded); every other route keeps the small limit.
  // A body parsed here is skipped by the global parser below.
  app.use(`${prefixPath}/profile`, json({ limit: PROFILE_JSON_BODY_LIMIT, strict: false }));
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT, strict: false });
  app.use(bodyParserErrorHandler);

  app.enableCors({
    origin: [...config.corsOrigins],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-Total-Count'],
    credentials: false,
    maxAge: 600,
  });

  app.useGlobalPipes(new ApiValidationPipe());
  app.useGlobalFilters(new ApiExceptionFilter());

  if (config.swaggerEnabled) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('SkillNexus API')
        .setDescription(
          'REST API for the SkillNexus student skill development and collaboration platform. ' +
            'Errors use the FastAPI-compatible `{ "detail": ... }` format.',
        )
        .setVersion('0.1.0')
        .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
        .build(),
    );
    SwaggerModule.setup(SWAGGER_PATH, app, document, {
      jsonDocumentUrl: `${SWAGGER_PATH}/openapi.json`,
    });
  }
}
