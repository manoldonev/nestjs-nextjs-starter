import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  CreateNoteDto,
  ListNotesQueryDto,
  NoteResponseDto,
} from './dto/notes.dto';
import { NotesService } from './notes.service';

@ApiTags('Notes')
@Controller('notes')
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  @ApiOperation({
    summary: 'List notes',
    description: 'Newest first, paginated',
  })
  @ApiResponse({ status: 200, type: [NoteResponseDto] })
  @ApiResponse({ status: 400, description: 'Invalid query' })
  list(@Query() query: ListNotesQueryDto): Promise<NoteResponseDto[]> {
    return this.notesService.list(query);
  }

  @Post()
  @ApiOperation({ summary: 'Create a note' })
  @ApiResponse({ status: 201, type: NoteResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid body' })
  create(@Body() dto: CreateNoteDto): Promise<NoteResponseDto> {
    return this.notesService.create(dto);
  }
}
