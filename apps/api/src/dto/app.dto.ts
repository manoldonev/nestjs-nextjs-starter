import { ApiProperty } from '@nestjs/swagger';

export class WelcomeResponseDto {
  @ApiProperty({
    example: 'Welcome to the API',
    description: 'Welcome message',
  })
  message: string;

  @ApiProperty({
    example: '/api/docs',
    description: 'Link to API documentation',
  })
  docs: string;
}
