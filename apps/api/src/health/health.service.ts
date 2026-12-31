import { inspect } from 'node:util';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { sql, type Database } from '@starter/db';
import {
  type AppConfigService,
  AppConfigServiceKey,
} from '../config/app.config.service';
import { DATABASE } from '../database/database.module';
import { HealthResponseDto } from './health.dto';

const DB_PING_TIMEOUT_MS = 5_000;

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(AppConfigServiceKey) private readonly config: AppConfigService
  ) {}

  async check(): Promise<HealthResponseDto> {
    const database = (await this.pingDatabase()) ? 'up' : 'down';
    return {
      status: database === 'up' ? 'ok' : 'error',
      database,
      timestamp: new Date().toISOString(),
      service: 'api',
      version: '0.1.0',
      commit: this.config.commit ?? null,
    };
  }

  private async pingDatabase(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.db.execute(sql`select 1`),
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('database ping timed out')),
            DB_PING_TIMEOUT_MS
          );
        }),
      ]);
      return true;
    } catch (error) {
      this.logger.error(
        'Database ping failed',
        error instanceof Error ? error.stack : inspect(error)
      );
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}
