-- Account flows (additive only; old app builds keep working):
--   users.tokenVersion      session revocation (JWT claim `tv`)
--   users.terms*            accepted terms of service
--   auth_tokens             one-time e-mail tokens (password reset, e-mail change); not synced
--   three indexes for the stats rebuild and list queries

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "termsAcceptedAt" TIMESTAMP(3),
ADD COLUMN     "termsVersion" TEXT,
ADD COLUMN     "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "auth_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "newEmail" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "auth_tokens_tokenHash_key" ON "auth_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "auth_tokens_userId_type_idx" ON "auth_tokens"("userId", "type");

-- CreateIndex
CREATE INDEX "exercises_creatorUserId_idx" ON "exercises"("creatorUserId");

-- CreateIndex
CREATE INDEX "workout_items_exerciseId_idx" ON "workout_items"("exerciseId");

-- CreateIndex
CREATE INDEX "workouts_userId_status_workoutDate_idx" ON "workouts"("userId", "status", "workoutDate");

-- AddForeignKey
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
