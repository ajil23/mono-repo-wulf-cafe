/*
  Warnings:

  - You are about to drop the column `refOrderItemId` on the `StockTransaction` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."StockTransaction" DROP COLUMN "refOrderItemId";

-- CreateTable
CREATE TABLE "public"."StockTransactionOrderItem" (
    "id" SERIAL NOT NULL,
    "stockTransactionId" INTEGER NOT NULL,
    "orderItemId" INTEGER NOT NULL,

    CONSTRAINT "StockTransactionOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StockTransactionOrderItem_stockTransactionId_orderItemId_key" ON "public"."StockTransactionOrderItem"("stockTransactionId", "orderItemId");

-- AddForeignKey
ALTER TABLE "public"."StockTransactionOrderItem" ADD CONSTRAINT "StockTransactionOrderItem_stockTransactionId_fkey" FOREIGN KEY ("stockTransactionId") REFERENCES "public"."StockTransaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."StockTransactionOrderItem" ADD CONSTRAINT "StockTransactionOrderItem_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "public"."OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
