import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { type ClientProvider, ClientsModule } from '@nestjs/microservices';
import { kafkaOptionsFactory } from './kafka.config.js';
import { KAFKA_CLIENT } from './kafka.constant.js';
import { KafkaService } from './kafka.service.js';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: KAFKA_CLIENT,
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService): ClientProvider => kafkaOptionsFactory(config),
      },
    ]),
  ],
  providers: [KafkaService],
  exports: [KafkaService],
})
export class KafkaModule {}
