import { Inject, Injectable, Logger } from '@nestjs/common';
import { desc, notes, type Database, type Note } from '@starter/db';
import { DATABASE } from '../database/database.module';
import { CreateNoteDto, ListNotesQueryDto } from './dto/notes.dto';

@Injectable()
export class NotesService {
  private readonly logger = new Logger(NotesService.name);

  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async list({ limit = 20, offset = 0 }: ListNotesQueryDto): Promise<Note[]> {
    return this.db
      .select()
      .from(notes)
      .orderBy(desc(notes.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async create(dto: CreateNoteDto): Promise<Note> {
    const [note] = await this.db
      .insert(notes)
      .values({ title: dto.title, body: dto.body ?? null })
      .returning();
    this.logger.log(`Note created: ${note.id}`);
    return note;
  }
}
