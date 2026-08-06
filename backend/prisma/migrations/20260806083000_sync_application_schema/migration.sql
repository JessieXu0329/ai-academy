-- Bring databases created only from the historical migrations in sync with
-- the current Prisma schema. All operations are additive and safe to apply
-- to an older database where some of these objects may already exist.

-- AlterTable
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "users_username_key" ON "users"("username");

-- AlterTable
ALTER TABLE "tutorials" ADD COLUMN IF NOT EXISTS "image_url" TEXT;
ALTER TABLE "tutorials" ADD COLUMN IF NOT EXISTS "content" TEXT;

-- AlterTable
ALTER TABLE "tags" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "tags" ADD COLUMN IF NOT EXISTS "category" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "knowledge_docs" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "content" TEXT,
    "category" TEXT NOT NULL DEFAULT '通用',
    "tags" TEXT[] NOT NULL,
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'published',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_docs_pkey" PRIMARY KEY ("id")
);
