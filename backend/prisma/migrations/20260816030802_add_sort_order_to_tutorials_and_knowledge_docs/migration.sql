-- AlterTable
ALTER TABLE "knowledge_docs" ADD COLUMN     "sort_order" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "tutorials" ADD COLUMN     "sort_order" INTEGER NOT NULL DEFAULT 0;
