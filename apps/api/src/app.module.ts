import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AppConfigModule } from './config/app.config.module';
import {
  AppConfigService,
  AppConfigServiceKey,
} from './config/app.config.service';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { NotesModule } from './notes/notes.module';
import { CloudflareThrottlerGuard } from './security/cloudflare-throttler.guard';

@Module({
  imports: [
    AppConfigModule,
    ThrottlerModule.forRootAsync({
      inject: [AppConfigServiceKey],
      useFactory: (config: AppConfigService) => ({
        throttlers: [
          { ttl: config.throttle.ttlMs, limit: config.throttle.limit },
        ],
      }),
    }),
    DatabaseModule,
    HealthModule,
    NotesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: CloudflareThrottlerGuard },
  ],
})
export class AppModule {}
