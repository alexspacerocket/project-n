import type { ConfigService } from '@nestjs/config';
import { type KafkaOptions, Transport } from '@nestjs/microservices';

export const kafkaOptionsFactory = (config: ConfigService): KafkaOptions => ({
  transport: Transport.KAFKA,
  options: {
    client: {
      clientId: config.getOrThrow<string>('KAFKA_CLIENT_ID'),
      brokers: config.getOrThrow<string>('KAFKA_CLIENT_BROKERS').split(','),
    },
    consumer: {
      groupId: config.getOrThrow<string>('KAFKA_CONSUMER_GROUP_ID'),
    },
    subscribe: {
      fromBeginning: true,
    },
  },
});
