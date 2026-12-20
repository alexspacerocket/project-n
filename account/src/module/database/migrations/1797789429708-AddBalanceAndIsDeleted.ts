import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBalanceAndIsDeleted1797789429708 implements MigrationInterface {
    name = 'AddBalanceAndIsDeleted1797789429708'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" ADD "balance" character varying NOT NULL DEFAULT '0'`);
        await queryRunner.query(`COMMENT ON COLUMN "user"."balance" IS 'Баланс'`);
        await queryRunner.query(`ALTER TABLE "user" ADD "isDeleted" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`COMMENT ON COLUMN "user"."isDeleted" IS 'Был ли удален аккаунт'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`COMMENT ON COLUMN "user"."isDeleted" IS 'Был ли удален аккаунт'`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "isDeleted"`);
        await queryRunner.query(`COMMENT ON COLUMN "user"."balance" IS 'Баланс'`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "balance"`);
    }

}
