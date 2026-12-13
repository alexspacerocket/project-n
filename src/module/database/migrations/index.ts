import type { MigrationInterface } from 'typeorm';

// Registry of database migration classes to be loaded by TypeORM
const migrations: (new () => MigrationInterface)[] = [];

export default migrations;
