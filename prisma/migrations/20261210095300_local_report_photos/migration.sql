ALTER TABLE "reports" ADD COLUMN "image_key" VARCHAR(41);
CREATE UNIQUE INDEX "reports_image_key_key" ON "reports"("image_key");

ALTER TABLE "reports" ADD CONSTRAINT "reports_one_image_source"
    CHECK ("image_key" IS NULL OR "image_url" IS NULL);
