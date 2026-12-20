import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { HealthIndicatorService } from '@nestjs/terminus';
import { sql } from 'drizzle-orm';
import type { Database } from '../database/database.config.js';

@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly indicators: HealthIndicatorService,
    @InjectDrizzle() private readonly db: Database,
  ) {}

  isHealthy(key: string) {
    // Return nothing from attempt(): its return value is copied into the response body.
    return this.indicators
      .check(key)
      .attempt(async () => {
        await this.db.execute(sql`SELECT 1`);
      })
      .withTimeout('1s');
  }
}
