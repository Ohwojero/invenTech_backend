import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddManagerAndSalesStaffToSales1760700000000 implements MigrationInterface {
  name = 'AddManagerAndSalesStaffToSales1760700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sales" 
      ADD COLUMN "managerId" uuid,
      ADD COLUMN "salesStaffId" uuid
    `);

    await queryRunner.query(`CREATE INDEX "IDX_sales_managerId" ON "sales" ("managerId")`);
    await queryRunner.query(`CREATE INDEX "IDX_sales_salesStaffId" ON "sales" ("salesStaffId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_sales_salesStaffId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_sales_managerId"`);
    await queryRunner.query(`
      ALTER TABLE "sales" 
      DROP COLUMN "salesStaffId",
      DROP COLUMN "managerId"
    `);
  }
}