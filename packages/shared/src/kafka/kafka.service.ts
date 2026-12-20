import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import type { Producer } from 'kafkajs';
import { firstValueFrom, lastValueFrom } from 'rxjs';
import { KAFKA_CLIENT } from './kafka.constant.js';
import type { KafkaEvent } from './kafka.interface.js';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(KAFKA_CLIENT) private readonly kafkaClient: ClientKafka) {}

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.kafkaClient.close();
  }

  subscribeToResponseOf(pattern: string): void {
    this.kafkaClient.subscribeToResponseOf(pattern);
  }

  connect(): Promise<Producer> {
    return this.kafkaClient.connect();
  }

  async send<Data, Result>(event: KafkaEvent<Data>): Promise<Result> {
    const req = this.kafkaClient.send<Result, Data>(event.eventName, event.data);
    return firstValueFrom(req);
  }

  async produce<Data>(event: KafkaEvent<Data>): Promise<void> {
    const req = this.kafkaClient.emit(event.eventName, event.data);
    await lastValueFrom(req);
  }
}
