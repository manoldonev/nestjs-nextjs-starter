import { Injectable, Logger } from '@nestjs/common';
import { WelcomeResponseDto } from './dto/app.dto';

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);

  getWelcome(): WelcomeResponseDto {
    this.logger.log('Welcome endpoint accessed');
    return {
      message: 'Welcome to the API',
      docs: '/api/docs',
    };
  }
}
