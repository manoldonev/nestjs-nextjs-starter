import type { Database } from '@starter/db';
import { appConfigLoader } from '../config/app.config.loader';
import { HealthService } from './health.service';

const serviceWith = (execute: jest.Mock): HealthService =>
  new HealthService({ execute } as unknown as Database, appConfigLoader());

describe('HealthService', () => {
  it('reports the database up when the ping succeeds', async () => {
    const service = serviceWith(jest.fn().mockResolvedValue({ rows: [] }));
    expect(await service.check()).toMatchObject({
      status: 'ok',
      database: 'up',
    });
  });

  it('reports the database down when the ping fails', async () => {
    const service = serviceWith(
      jest.fn().mockRejectedValue(new Error('refused'))
    );
    jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    const result = await service.check();
    expect(result).toMatchObject({ status: 'error', database: 'down' });
  });

  it('gives the commit that Render built, and null elsewhere', async () => {
    const service = serviceWith(jest.fn().mockResolvedValue({ rows: [] }));
    const commit = 'a'.repeat(40);
    const env = jest.replaceProperty(process, 'env', {
      RENDER_GIT_COMMIT: commit,
    });
    try {
      expect(await service.check()).toMatchObject({ commit });
      env.replaceValue({});
      expect(await service.check()).toMatchObject({ commit: null });
    } finally {
      env.restore();
    }
  });
});
