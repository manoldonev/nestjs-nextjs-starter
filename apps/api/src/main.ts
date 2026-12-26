import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import {
  AppConfigService,
  AppConfigServiceKey,
} from './config/app.config.service';
import { applyAppSecurity } from './security/app-security';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');
  const config = app.get<AppConfigService>(AppConfigServiceKey);

  applyAppSecurity(app);
  app.enableShutdownHooks();

  await app.listen(config.port, '0.0.0.0');

  logger.log(`API listening on port ${config.port} (${config.nodeEnv})`);
  if (config.swaggerEnabled) {
    logger.log(`API docs at /api/docs`);
  }
}

void bootstrap();
