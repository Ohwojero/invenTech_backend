import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1760461200000 implements MigrationInterface {
  name = 'InitialSchema1760461200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(`CREATE TYPE "public"."account_type_enum" AS ENUM('individual', 'organisation')`);
    await queryRunner.query(
      `CREATE TYPE "public"."user_role_enum" AS ENUM('super_admin', 'branch_manager', 'sales_staff', 'technician', 'platform_owner')`,
    );
    await queryRunner.query(`CREATE TYPE "public"."payment_method_enum" AS ENUM('cash', 'pos', 'transfer')`);
    await queryRunner.query(`CREATE TYPE "public"."sale_status_enum" AS ENUM('completed', 'pending', 'cancelled')`);
    await queryRunner.query(
      `CREATE TYPE "public"."expense_category_enum" AS ENUM('rent', 'electricity', 'salary', 'internet', 'miscellaneous')`,
    );

    await queryRunner.query(`
      CREATE TABLE "stores" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "name" character varying NOT NULL,
        "accountType" "public"."account_type_enum" NOT NULL,
        "isActive" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_stores_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "branches" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "name" character varying NOT NULL,
        "city" character varying,
        "address" character varying,
        "storeId" uuid NOT NULL,
        CONSTRAINT "PK_branches_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_branches_storeId" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "email" character varying NOT NULL,
        "name" character varying NOT NULL,
        "passwordHash" character varying NOT NULL,
        "role" "public"."user_role_enum" NOT NULL,
        "accountType" "public"."account_type_enum" NOT NULL,
        "storeId" uuid NOT NULL,
        "branchId" uuid,
        "isActive" boolean NOT NULL DEFAULT true,
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_users_storeId" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_users_branchId" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "refresh_tokens" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "userId" uuid NOT NULL,
        "tokenId" character varying NOT NULL,
        "tokenHash" character varying NOT NULL,
        "expiresAt" TIMESTAMP NOT NULL,
        "revoked" boolean NOT NULL DEFAULT false,
        CONSTRAINT "UQ_refresh_tokens_tokenId" UNIQUE ("tokenId"),
        CONSTRAINT "PK_refresh_tokens_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_refresh_tokens_userId" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "phones" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "storeId" uuid NOT NULL,
        "branchId" uuid,
        "name" character varying NOT NULL,
        "brand" character varying NOT NULL,
        "model" character varying NOT NULL,
        "color" character varying,
        "imei" character varying,
        "costPrice" numeric(14,2) NOT NULL,
        "sellingPrice" numeric(14,2) NOT NULL,
        "quantity" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_phones_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "accessories" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "storeId" uuid NOT NULL,
        "branchId" uuid,
        "name" character varying NOT NULL,
        "category" character varying NOT NULL,
        "sku" character varying,
        "costPrice" numeric(14,2) NOT NULL,
        "sellingPrice" numeric(14,2) NOT NULL,
        "quantity" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_accessories_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sales" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "saleNumber" character varying NOT NULL,
        "storeId" uuid NOT NULL,
        "branchId" uuid,
        "createdByUserId" uuid NOT NULL,
        "customerName" character varying,
        "customerPhone" character varying,
        "subtotal" numeric(14,2) NOT NULL DEFAULT 0,
        "tax" numeric(14,2) NOT NULL DEFAULT 0,
        "total" numeric(14,2) NOT NULL DEFAULT 0,
        "paymentMethod" "public"."payment_method_enum" NOT NULL,
        "status" "public"."sale_status_enum" NOT NULL DEFAULT 'completed',
        CONSTRAINT "UQ_sales_saleNumber" UNIQUE ("saleNumber"),
        CONSTRAINT "PK_sales_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sale_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "saleId" uuid NOT NULL,
        "phoneId" uuid,
        "accessoryId" uuid,
        "itemName" character varying NOT NULL,
        "quantity" integer NOT NULL,
        "unitPrice" numeric(14,2) NOT NULL,
        "totalPrice" numeric(14,2) NOT NULL,
        CONSTRAINT "PK_sale_items_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sale_items_saleId" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "expenses" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "storeId" uuid NOT NULL,
        "branchId" uuid,
        "createdByUserId" uuid NOT NULL,
        "category" "public"."expense_category_enum" NOT NULL,
        "amount" numeric(14,2) NOT NULL,
        "description" character varying NOT NULL,
        "paymentMethod" "public"."payment_method_enum" NOT NULL,
        "date" date NOT NULL,
        CONSTRAINT "PK_expenses_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_branches_storeId" ON "branches" ("storeId")`);
    await queryRunner.query(`CREATE INDEX "IDX_users_storeId" ON "users" ("storeId")`);
    await queryRunner.query(`CREATE INDEX "IDX_users_branchId" ON "users" ("branchId")`);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_userId" ON "refresh_tokens" ("userId")`);
    await queryRunner.query(`CREATE INDEX "IDX_phones_storeId" ON "phones" ("storeId")`);
    await queryRunner.query(`CREATE INDEX "IDX_phones_branchId" ON "phones" ("branchId")`);
    await queryRunner.query(`CREATE INDEX "IDX_accessories_storeId" ON "accessories" ("storeId")`);
    await queryRunner.query(`CREATE INDEX "IDX_accessories_branchId" ON "accessories" ("branchId")`);
    await queryRunner.query(`CREATE INDEX "IDX_sales_storeId" ON "sales" ("storeId")`);
    await queryRunner.query(`CREATE INDEX "IDX_sales_branchId" ON "sales" ("branchId")`);
    await queryRunner.query(`CREATE INDEX "IDX_sales_createdByUserId" ON "sales" ("createdByUserId")`);
    await queryRunner.query(`CREATE INDEX "IDX_sales_createdAt" ON "sales" ("createdAt")`);
    await queryRunner.query(`CREATE INDEX "IDX_expenses_storeId" ON "expenses" ("storeId")`);
    await queryRunner.query(`CREATE INDEX "IDX_expenses_branchId" ON "expenses" ("branchId")`);
    await queryRunner.query(`CREATE INDEX "IDX_expenses_createdByUserId" ON "expenses" ("createdByUserId")`);
    await queryRunner.query(`CREATE INDEX "IDX_expenses_date" ON "expenses" ("date")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_expenses_date"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_expenses_createdByUserId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_expenses_branchId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_expenses_storeId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_sales_createdAt"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_sales_createdByUserId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_sales_branchId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_sales_storeId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_accessories_branchId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_accessories_storeId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_phones_branchId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_phones_storeId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_refresh_tokens_userId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_users_branchId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_users_storeId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_branches_storeId"`);

    await queryRunner.query(`DROP TABLE "expenses"`);
    await queryRunner.query(`DROP TABLE "sale_items"`);
    await queryRunner.query(`DROP TABLE "sales"`);
    await queryRunner.query(`DROP TABLE "accessories"`);
    await queryRunner.query(`DROP TABLE "phones"`);
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TABLE "branches"`);
    await queryRunner.query(`DROP TABLE "stores"`);

    await queryRunner.query(`DROP TYPE "public"."expense_category_enum"`);
    await queryRunner.query(`DROP TYPE "public"."sale_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."payment_method_enum"`);
    await queryRunner.query(`DROP TYPE "public"."user_role_enum"`);
    await queryRunner.query(`DROP TYPE "public"."account_type_enum"`);
  }
}
