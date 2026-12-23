import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { MicroserviceOptions } from '@nestjs/microservices';
import { type NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { configureHttpServerTimeouts, createAppLogger } from '@project-n/shared';
import { kafkaOptionsFactory } from '@project-n/shared/kafka';
import { AppModule, ObserveInstrument } from './module/app.module.js';

async function bootstrap() {
  // With an explicit adapter, NestFactory options MUST be the third argument
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter({ trustProxy: 'loopback, linklocal, uniquelocal' }),
    {
      instrument: ObserveInstrument,
      logger: createAppLogger(),
    },
  );
  // Gracefully close active connections (DB, Observe) on process shutdown (SIGTERM/SIGINT)
  app.enableShutdownHooks();

  // Retrieve ConfigService from the DI container to read validated .env settings
  const config = app.get(ConfigService);
  const prefix = config.getOrThrow<string>('HTTP_PREFIX');
  const host = config.getOrThrow<string>('HTTP_HOST');
  const port = config.getOrThrow<number>('HTTP_PORT');
  const serviceName = config.getOrThrow<string>('SERVICE_NAME');

  // Global URL prefix for all microservice controllers (e.g., /api/transaction)
  app.setGlobalPrefix(prefix, { exclude: ['health', 'ready'] });
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  // Connect Kafka transport for listening to Saga events
  app.connectMicroservice<MicroserviceOptions>(kafkaOptionsFactory(config));

  // Define OpenAPI specification metadata for Swagger UI
  const configSwagger = new DocumentBuilder()
    .setTitle(`${serviceName} microservice`)
    .setDescription('API Documentation')
    .addBearerAuth()
    .addServer(`http://${host}:${port}${prefix}`)
    .build();

  // Scan Nest controllers/decorators to build the OpenAPI schema,
  // then serve Swagger UI at ${prefix}/docs (and JSON at ${prefix}/docs-json)
  const document = SwaggerModule.createDocument(app, configSwagger);
  SwaggerModule.setup(`${prefix}/docs`, app, document);

  configureHttpServerTimeouts(app.getHttpServer());
  await app.startAllMicroservices();
  await app.listen(port);
}
await bootstrap();
