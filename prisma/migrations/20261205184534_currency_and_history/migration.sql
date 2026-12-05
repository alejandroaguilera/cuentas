-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'MXN',
ADD COLUMN     "fxRate" DOUBLE PRECISION,
ADD COLUMN     "originalAmountCents" INTEGER;

-- AlterTable
ALTER TABLE "ExpenseShare" ADD COLUMN     "originalCents" INTEGER;

-- CreateTable
CREATE TABLE "ExpenseLog" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "expenseId" TEXT,
    "expenseTitle" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "changes" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExpenseLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExpenseLog_eventId_idx" ON "ExpenseLog"("eventId");

-- CreateIndex
CREATE INDEX "ExpenseLog_expenseId_idx" ON "ExpenseLog"("expenseId");

-- AddForeignKey
ALTER TABLE "ExpenseLog" ADD CONSTRAINT "ExpenseLog_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpenseLog" ADD CONSTRAINT "ExpenseLog_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpenseLog" ADD CONSTRAINT "ExpenseLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Historial inicial: los gastos que ya existían aparecen como registrados por quien los creó.
INSERT INTO "ExpenseLog" ("id", "eventId", "expenseId", "expenseTitle", "actorId", "actorName", "action", "changes", "createdAt")
SELECT gen_random_uuid()::text, e."eventId", e."id", e."title", m."id", COALESCE(m."name", 'Alguien'), 'created', '[]'::jsonb, e."createdAt"
FROM "Expense" e LEFT JOIN "Member" m ON m."id" = e."createdById";
