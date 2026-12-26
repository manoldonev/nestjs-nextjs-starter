import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { appConfigLoader } from './app.config.loader';
import { validationSchema } from './envValidation';

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [appConfigLoader],
      isGlobal: true,
      expandVariables: true,
      cache: true,
      envFilePath: ['.env.local', '.env', '../../.env.local', '../../.env'],
      // ConfigModule writes what this returns to process.env, where the config
      // getters read it; a variable that is already set there wins. Return the
      // input, not the parsed data, so no default or converted value is written.
      validate: (env) => {
        validationSchema.validate(env);
        return env;
      },
    }),
  ],
  providers: [],
  exports: [],
})
export class AppConfigModule {}
