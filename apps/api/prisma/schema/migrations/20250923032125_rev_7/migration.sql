-- CreateTable
CREATE TABLE "public"."PrepTime" (
    "id" SERIAL NOT NULL,
    "orderItemId" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "actualMinutes" INTEGER,
    "estimatedMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrepTime_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PrepTime_orderItemId_key" ON "public"."PrepTime"("orderItemId");

-- AddForeignKey
ALTER TABLE "public"."PrepTime" ADD CONSTRAINT "PrepTime_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "public"."OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
