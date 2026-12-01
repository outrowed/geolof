-- AlterTable
ALTER TABLE "reports" ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX "reports_coordinates_idx" ON "reports"("latitude", "longitude");


-- Both coordinates are optional together, and stored points must be in range.
ALTER TABLE "reports"
  ADD CONSTRAINT "reports_coordinates_pair_check" CHECK (
    ("latitude" IS NULL AND "longitude" IS NULL)
    OR (
      "latitude" BETWEEN -90 AND 90
      AND "longitude" BETWEEN -180 AND 180
    )
  );
