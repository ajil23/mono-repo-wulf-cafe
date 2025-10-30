/*
  Warnings:

  - The values [wALK_IN] on the enum `OrderSource` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "OrderSource_new" AS ENUM ('QR_SCAN', 'RESERVATION', 'WALK_IN');
ALTER TABLE "Order" ALTER COLUMN "source" TYPE "OrderSource_new" USING ("source"::text::"OrderSource_new");
ALTER TYPE "OrderSource" RENAME TO "OrderSource_old";
ALTER TYPE "OrderSource_new" RENAME TO "OrderSource";
DROP TYPE "public"."OrderSource_old";
COMMIT;
