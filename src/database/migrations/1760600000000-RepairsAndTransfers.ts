import { MigrationInterface, QueryRunner } from 'typeorm';

export class RepairsAndTransfers1760600000000 implements MigrationInterface {
  name = 'RepairsAndTransfers1760600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."repair_status_enum" AS ENUM('pending', 'in_progress', 'completed', 'collected', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."transfer_status_enum" AS ENUM('pending', 'approved', 'rejected', 'cancelled')`,
    );

    await queryRunner.query(`
      CREATE TABLE "repairs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "storeId" uuid NOT NULL,
        "branchId" uuid,
        "createdByUserId" uuid NOT NULL,
        "assignedTechnicianId" uuid,
        "customerName" character varying NOT NULL,
        "customerPhone" character varying NOT NULL,
        "deviceModel" character varying NOT NULL,
        "imei" character varying,
        "issue" text NOT NULL,
        "diagnosis" text,
        "repairCost" numeric(14,2) NOT NULL DEFAULT 0,
        "status" "public"."repair_status_enum" NOT NULL DEFAULT 'pending',
        "dateReceived" date NOT NULL,
        "dateCompleted" date,
        "dateCollected" date,
        CONSTRAINT "PK_repairs_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "transfers" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "storeId" uuid NOT NULL,
        "fromBranchId" uuid NOT NULL,
        "toBranchId" uuid NOT NULL,
        "requestedByUserId" uuid NOT NULL,
        "approvedByUserId" uuid,
        "items" jsonb NOT NULL DEFAULT '[]',
        "status" "public"."transfer_status_enum" NOT NULL DEFAULT 'pending',
        "notes" character varying,
        "approvedAt" TIMESTAMP,
        "rejectedAt" TIMESTAMP,
        CONSTRAINT "PK_transfers_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_repairs_storeId" ON "repairs" ("storeId")`);
    await queryRunner.query(`CREATE INDEX "IDX_repairs_branchId" ON "repairs" ("branchId")`);
    await queryRunner.query(`CREATE INDEX "IDX_repairs_createdByUserId" ON "repairs" ("createdByUserId")`);
    await queryRunner.query(`CREATE INDEX "IDX_repairs_assignedTechnicianId" ON "repairs" ("assignedTechnicianId")`);
    await queryRunner.query(`CREATE INDEX "IDX_repairs_status" ON "repairs" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_repairs_dateReceived" ON "repairs" ("dateReceived")`);

    await queryRunner.query(`CREATE INDEX "IDX_transfers_storeId" ON "transfers" ("storeId")`);
    await queryRunner.query(`CREATE INDEX "IDX_transfers_fromBranchId" ON "transfers" ("fromBranchId")`);
    await queryRunner.query(`CREATE INDEX "IDX_transfers_toBranchId" ON "transfers" ("toBranchId")`);
    await queryRunner.query(`CREATE INDEX "IDX_transfers_requestedByUserId" ON "transfers" ("requestedByUserId")`);
    await queryRunner.query(`CREATE INDEX "IDX_transfers_status" ON "transfers" ("status")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_transfers_status"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_transfers_requestedByUserId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_transfers_toBranchId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_transfers_fromBranchId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_transfers_storeId"`);

    await queryRunner.query(`DROP INDEX "public"."IDX_repairs_dateReceived"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_repairs_status"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_repairs_assignedTechnicianId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_repairs_createdByUserId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_repairs_branchId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_repairs_storeId"`);

    await queryRunner.query(`DROP TABLE "transfers"`);
    await queryRunner.query(`DROP TABLE "repairs"`);
    await queryRunner.query(`DROP TYPE "public"."transfer_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."repair_status_enum"`);
  }
}
