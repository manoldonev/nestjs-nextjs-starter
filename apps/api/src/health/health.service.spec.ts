import type { Database } from '@starter/db';
import { HealthService } from './health.service';

describe('HealthService', () => {
  it('reports the database up when the ping succeeds', async () => {
    const db = { execute: jest.fn().mockResolvedValue({ rows: [] }) };
    const result = await new HealthService(db as unknown as Database).check();
    expect(result).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('reports the database down when the ping fails', async () => {
    const db = { execute: jest.fn().mockRejectedValue(new Error('refused')) };
    const service = new HealthService(db as unknown as Database);
    jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    const result = await service.check();
    expect(result).toMatchObject({ status: 'error', database: 'down' });
  });
});
