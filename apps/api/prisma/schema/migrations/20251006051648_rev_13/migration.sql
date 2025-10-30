-- CreateEnum
CREATE TYPE "public"."ReservationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'ARRIVED', 'COMPLETED', 'CANCELED', 'EXPIRED');

-- AlterEnum
ALTER TYPE "public"."OrderItemStatus" ADD VALUE 'COMPLETED';

-- AlterEnum
ALTER TYPE "public"."OrderStatus" ADD VALUE 'COMPLETED';
