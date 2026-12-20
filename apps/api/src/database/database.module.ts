import {
  Global,
  Inject,
  Injectable,
  Module,
  OnApplicationShutdown,
} from '@nestjs/common';
import { createDb, type Database, type DbHandle } from '@starter/db';
import {
  AppConfigService,
  AppConfigServiceKey,
} from '../config/app.config.service';

export const DB_HANDLE = Symbol('DB_HANDLE');
export const DATABASE = Symbol('DATABASE');

@Injectable()
class DatabaseLifecycle implements OnApplicationShutdown {
  constructor(@Inject(DB_HANDLE) private readonly handle: DbHandle) {}

  async onApplicationShutdown() {
    await this.handle.pool.end();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: DB_HANDLE,
      inject: [AppConfigServiceKey],
      useFactory: (config: AppConfigService): DbHandle =>
        createDb(config.databaseUrl, config.nodeEnv),
    },
    {
      provide: DATABASE,
      inject: [DB_HANDLE],
      useFactory: (handle: DbHandle): Database => handle.db,
    },
    DatabaseLifecycle,
  ],
  exports: [DATABASE],
})
export class DatabaseModule {}
