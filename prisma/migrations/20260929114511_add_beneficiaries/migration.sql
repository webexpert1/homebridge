/*
  Warnings:

  - You are about to drop the column `phoneNumber` on the `Beneficiary` table. All the data in the column will be lost.
  - You are about to drop the column `relationship` on the `Beneficiary` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[userId,accountNumber,bankCode]` on the table `Beneficiary` will be added. If there are existing duplicate values, this will fail.
  - Made the column `bankName` on table `Beneficiary` required. This step will fail if there are existing NULL values in that column.
  - Made the column `accountNumber` on table `Beneficiary` required. This step will fail if there are existing NULL values in that column.
  - Made the column `bankCode` on table `Beneficiary` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "BeneficiaryStatus" AS ENUM ('UNVERIFIED', 'VERIFIED', 'VERIFICATION_FAILED');

-- DropForeignKey
ALTER TABLE "Beneficiary" DROP CONSTRAINT "Beneficiary_userId_fkey";

-- AlterTable
ALTER TABLE "Beneficiary" DROP COLUMN "phoneNumber",
DROP COLUMN "relationship",
ADD COLUMN     "status" "BeneficiaryStatus" NOT NULL DEFAULT 'UNVERIFIED',
ADD COLUMN     "verificationMessage" TEXT,
ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ALTER COLUMN "bankName" SET NOT NULL,
ALTER COLUMN "accountNumber" SET NOT NULL,
ALTER COLUMN "bankCode" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Beneficiary_userId_idx" ON "Beneficiary"("userId");

-- CreateIndex
CREATE INDEX "Beneficiary_userId_status_idx" ON "Beneficiary"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Beneficiary_userId_accountNumber_bankCode_key" ON "Beneficiary"("userId", "accountNumber", "bankCode");

-- AddForeignKey
ALTER TABLE "Beneficiary" ADD CONSTRAINT "Beneficiary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
