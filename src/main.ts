import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './module/app.module.js';
import { ConfigService } from '@nestjs/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  const config = app.get(ConfigService);

  app.setGlobalPrefix(config.getOrThrow<string>('HTTP_PREFIX'));

  await app.listen(config.getOrThrow<string>('HTTP_PORT'));
}
await bootstrap();
