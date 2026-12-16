/*
  Warnings:

  - You are about to drop the column `signature` on the `WebhookEvent` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[reference]` on the table `Transfer` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `reference` to the `Transfer` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Transfer" ADD COLUMN "reference" TEXT;
UPDATE "Transfer" SET "reference" = id WHERE "reference" IS NULL;
ALTER TABLE "Transfer" ALTER COLUMN "reference" SET NOT NULL;

-- AlterTable
ALTER TABLE "WebhookEvent" DROP COLUMN "signature";

-- CreateIndex
CREATE UNIQUE INDEX "Transfer_reference_key" ON "Transfer"("reference");

-- CreateIndex
CREATE INDEX "WebhookEvent_eventId_idx" ON "WebhookEvent"("eventId");
