/*
  Warnings:

  - The values [CANCELLED] on the enum `OrderItemStatus` will be removed. If these variants are still used in the database, this will fail.
  - The values [PREPAIRING] on the enum `OrderStatus` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `qrcodeId` on the `CafeTable` table. All the data in the column will be lost.
  - The `status` column on the `CafeTable` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - A unique constraint covering the columns `[tableId]` on the table `QRCode` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "public"."TableStatus" AS ENUM ('AVAILABLE', 'OCCUPIED', 'RESERVED', 'MAINTENANCE');

-- AlterEnum
BEGIN;
CREATE TYPE "public"."OrderItemStatus_new" AS ENUM ('PENDING', 'PREPARING', 'READY', 'SERVED', 'CANCELED');
ALTER TABLE "public"."OrderItem" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."OrderItem" ALTER COLUMN "status" TYPE "public"."OrderItemStatus_new" USING ("status"::text::"public"."OrderItemStatus_new");
ALTER TYPE "public"."OrderItemStatus" RENAME TO "OrderItemStatus_old";
ALTER TYPE "public"."OrderItemStatus_new" RENAME TO "OrderItemStatus";
DROP TYPE "public"."OrderItemStatus_old";
ALTER TABLE "public"."OrderItem" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "public"."OrderStatus_new" AS ENUM ('PENDING', 'PREPARING', 'CANCELED', 'READY', 'SERVED');
ALTER TABLE "public"."Order" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."Order" ALTER COLUMN "status" TYPE "public"."OrderStatus_new" USING ("status"::text::"public"."OrderStatus_new");
ALTER TYPE "public"."OrderStatus" RENAME TO "OrderStatus_old";
ALTER TYPE "public"."OrderStatus_new" RENAME TO "OrderStatus";
DROP TYPE "public"."OrderStatus_old";
ALTER TABLE "public"."Order" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

-- DropForeignKey
ALTER TABLE "public"."CafeTable" DROP CONSTRAINT "CafeTable_qrcodeId_fkey";

-- DropIndex
DROP INDEX "public"."CafeTable_qrcodeId_key";

-- AlterTable
ALTER TABLE "public"."CafeTable" DROP COLUMN "qrcodeId",
DROP COLUMN "status",
ADD COLUMN     "status" "public"."TableStatus";

-- CreateIndex
CREATE UNIQUE INDEX "QRCode_tableId_key" ON "public"."QRCode"("tableId");

-- AddForeignKey
ALTER TABLE "public"."QRCode" ADD CONSTRAINT "QRCode_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "public"."CafeTable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
