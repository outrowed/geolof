CREATE TYPE "report_status" AS ENUM ('ACTIVE', 'COMPLETED', 'RETRACTED');

ALTER TABLE "reports"
ADD COLUMN "status" "report_status" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "retraction_reason" VARCHAR(500);
