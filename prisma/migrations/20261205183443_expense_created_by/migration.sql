-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "createdById" TEXT;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Los gastos existentes los registró el creador del evento.
UPDATE "Expense" e SET "createdById" = m."id" FROM "Member" m WHERE m."eventId" = e."eventId" AND m."isOwner" = true AND e."createdById" IS NULL;
