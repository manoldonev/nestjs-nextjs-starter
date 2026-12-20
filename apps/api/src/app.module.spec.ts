import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';
import { HealthController } from './health/health.controller';
import { NotesController } from './notes/notes.controller';

describe('AppModule', () => {
  it('wires every module without connecting to the database', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    expect(moduleRef.get(HealthController)).toBeDefined();
    expect(moduleRef.get(NotesController)).toBeDefined();
    await moduleRef.close();
  });
});
