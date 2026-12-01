-- A report now uses a free-text area, with an optional sublocation detail.
ALTER TABLE "reports" ADD COLUMN "location_area" VARCHAR(200);

-- Preserve the display of reports created before the area field existed.
UPDATE "reports"
SET "location_area" = (
  SELECT "name" FROM "locations" WHERE "locations"."id" = "reports"."location_id"
)
WHERE "location_area" IS NULL AND "location_id" IS NOT NULL;

ALTER TABLE "reports" ALTER COLUMN "location_id" DROP NOT NULL;
