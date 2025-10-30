-- CreateEnum
CREATE TYPE "public"."StockTransactionType" AS ENUM ('RESERVE', 'DEDUCT', 'RELEASE', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "public"."StockTransactionStatus" AS ENUM ('ACTIVE', 'RELEASED', 'CONVERTED');

-- AlterTable
ALTER TABLE "public"."StockTransaction" ADD COLUMN     "convertedAt" TIMESTAMP(3),
ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "orderId" INTEGER,
ADD COLUMN     "releasedAt" TIMESTAMP(3),
ADD COLUMN     "status" "public"."StockTransactionStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "type" "public"."StockTransactionType" NOT NULL DEFAULT 'DEDUCT';

-- CreateIndex
CREATE INDEX "StockTransaction_orderId_idx" ON "public"."StockTransaction"("orderId");

-- CreateIndex
CREATE INDEX "StockTransaction_ingredientId_idx" ON "public"."StockTransaction"("ingredientId");

-- CreateIndex
CREATE INDEX "StockTransaction_type_status_idx" ON "public"."StockTransaction"("type", "status");

-- CreateIndex
CREATE INDEX "StockTransaction_expiresAt_idx" ON "public"."StockTransaction"("expiresAt");
