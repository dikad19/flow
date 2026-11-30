/*
  Warnings:

  - A unique constraint covering the columns `[recurringId,occurrenceKey]` on the table `transactions` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "occurrenceKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "transactions_recurringId_occurrenceKey_key" ON "transactions"("recurringId", "occurrenceKey");
