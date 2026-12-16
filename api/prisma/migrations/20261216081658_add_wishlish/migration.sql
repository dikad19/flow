-- CreateEnum
CREATE TYPE "WishStatus" AS ENUM ('WAITING', 'READY', 'PURCHASED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WishSource" AS ENUM ('MANUAL', 'PAUSE');

-- AlterEnum
ALTER TYPE "ExpSource" ADD VALUE 'WISHLIST_CANCEL';

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'WISHLIST_READY';

-- CreateTable
CREATE TABLE "wishlist_items" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "categoryId" TEXT,
    "name" TEXT NOT NULL,
    "estimatedPrice" DECIMAL(18,2) NOT NULL,
    "reason" TEXT,
    "url" TEXT,
    "source" "WishSource" NOT NULL DEFAULT 'MANUAL',
    "status" "WishStatus" NOT NULL DEFAULT 'WAITING',
    "coolingDays" INTEGER NOT NULL DEFAULT 7,
    "remindAt" TIMESTAMP(3) NOT NULL,
    "extendedCount" INTEGER NOT NULL DEFAULT 0,
    "decidedAt" TIMESTAMP(3),
    "transactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wishlist_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "wishlist_items_transactionId_key" ON "wishlist_items"("transactionId");

-- CreateIndex
CREATE INDEX "wishlist_items_userId_status_idx" ON "wishlist_items"("userId", "status");

-- CreateIndex
CREATE INDEX "wishlist_items_status_remindAt_idx" ON "wishlist_items"("status", "remindAt");

-- AddForeignKey
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
