-- CreateTable
CREATE TABLE "pin_reset_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pin_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pin_reset_tokens_tokenHash_key" ON "pin_reset_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "pin_reset_tokens_userId_idx" ON "pin_reset_tokens"("userId");

-- AddForeignKey
ALTER TABLE "pin_reset_tokens" ADD CONSTRAINT "pin_reset_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
