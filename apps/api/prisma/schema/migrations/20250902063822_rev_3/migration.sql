/*
  Warnings:

  - You are about to drop the column `createdBtStaffId` on the `StockTransaction` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."StockTransaction" DROP COLUMN "createdBtStaffId",
ADD COLUMN     "createdByStaffId" INTEGER;
