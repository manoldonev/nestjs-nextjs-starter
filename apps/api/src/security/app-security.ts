import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import {
  AppConfigService,
  AppConfigServiceKey,
} from '../config/app.config.service';
import { createOriginLock } from './origin-lock.middleware';

/**
 * Applies the security baseline of docs/security.md, and Swagger when it is
 * enabled. It is apart from main.ts so that a spec can boot the same app. The
 * order matters: the origin lock refuses a request before anything else runs.
 */
export function applyAppSecurity(app: INestApplication): void {
  const config = app.get<AppConfigService>(AppConfigServiceKey);

  app.use(
    createOriginLock({
      enabled: config.isProduction,
      secret: config.originVerifySecret,
    })
  );

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
    })
  );

  app.enableCors({ origin: config.corsOrigins, credentials: true });
  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    })
  );

  if (config.swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('API')
      .setDescription('API Documentation')
      .setVersion('0.1.0')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    // Swagger UI loads its own same-origin scripts and inline styles; the strict
    // API policy above still applies to every other route.
    app.use(
      '/api/docs',
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:'],
            frameAncestors: ["'none'"],
          },
        },
      })
    );
    SwaggerModule.setup('api/docs', app, document);
  }
}
