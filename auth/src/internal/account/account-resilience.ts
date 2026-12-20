import {
  HttpException,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ResilienceEvents } from '@nestjs/resilience';
import axios from 'axios';
import type { Subscription } from 'rxjs';

export const isTransientAccountError = (error: unknown): boolean => {
  if (axios.isAxiosError(error)) {
    if (error.response) {
      return error.response.status >= 500 || error.response.status === 429;
    }
    return true;
  }

  if (error instanceof HttpException) {
    return error.getStatus() >= 500;
  }

  return true;
};

@Injectable()
export class ResilienceLogger implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Resilience');
  private subscription?: Subscription;

  constructor(private readonly resilienceEvents: ResilienceEvents) {}

  onModuleInit() {
    this.subscription = this.resilienceEvents.events$.subscribe((event) => {
      switch (event.type) {
        case 'circuit-open':
        case 'circuit-half-open':
        case 'circuit-closed':
          this.logger.warn(
            `Circuit "${event.policy}" went from ${event.from} to ${event.to}`,
          );
          break;
        case 'timeout':
          this.logger.warn(
            `Policy "${event.policy}" timed out after ${event.timeoutMs}ms`,
            { source: event.source },
          );
          break;
        case 'retry':
          this.logger.warn(
            `Retrying "${event.policy}" (attempt ${event.attempt}) in ${event.delayMs}ms`,
            { source: event.source },
          );
          break;
      }
    });
  }

  onModuleDestroy() {
    this.subscription?.unsubscribe();
  }
}
