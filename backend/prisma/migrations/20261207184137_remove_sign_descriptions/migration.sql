/*
  Warnings:

  - You are about to drop the column `description` on the `Sign` table. All the data in the column will be lost.
  - You are about to drop the column `facial_expression` on the `Sign` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Sign" DROP COLUMN "description",
DROP COLUMN "facial_expression";
