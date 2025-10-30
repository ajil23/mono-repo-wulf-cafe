/*
  Warnings:

  - You are about to drop the column `orderItemsData` on the `KitchenTicket` table. All the data in the column will be lost.
  - The `tableLabel` column on the `KitchenTicket` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Added the required column `snapshotData` to the `KitchenTicket` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "KitchenTicket" DROP COLUMN "orderItemsData",
ADD COLUMN     "snapshotData" JSONB NOT NULL,
DROP COLUMN "tableLabel",
ADD COLUMN     "tableLabel" TEXT[];
