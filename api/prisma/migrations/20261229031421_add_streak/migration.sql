-- AlterTable
ALTER TABLE "user_progress" ADD COLUMN     "currentStreak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "freezeCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastStreakKey" TEXT,
ADD COLUMN     "longestStreak" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "streak_days" (
    "userId" TEXT NOT NULL,
    "dayKey" TEXT NOT NULL,
    "noSpend" BOOLEAN NOT NULL DEFAULT false,
    "frozen" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "streak_days_pkey" PRIMARY KEY ("userId","dayKey")
);

-- AddForeignKey
ALTER TABLE "streak_days" ADD CONSTRAINT "streak_days_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
