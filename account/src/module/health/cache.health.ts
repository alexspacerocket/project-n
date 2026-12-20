import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import type { Cache } from 'cache-manager';

@Injectable()
export class CacheHealthIndicator {
  constructor(
    private readonly indicators: HealthIndicatorService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  isHealthy(key: string) {
    // Return nothing from attempt(): its return value is copied into the response body.
    return this.indicators
      .check(key)
      .attempt(async () => {
        await this.cache.get('__health__');
      })
      .withTimeout('1s');
  }
}
