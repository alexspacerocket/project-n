import dotenv from 'dotenv';
import { DataSource } from 'typeorm';
import { TransactionEntity } from '../module/transaction/entities/transaction.entity.js';

// Standalone DataSource for the TypeORM CLI: migration commands run outside NestJS
// before ConfigService exists, so .env is loaded directly via dotenv.
dotenv.config({ path: '.env' });

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  synchronize: false,
  entities: [TransactionEntity],
  migrations: [process.env.DB_MIGRATIONS ?? 'dist/module/database/migrations/*.js'],
  migrationsRun: process.env.DB_MIGRATIONS_RUN === 'true',
  migrationsTableName: process.env.DB_MIGRATIONS_TABLE_NAME,
});
