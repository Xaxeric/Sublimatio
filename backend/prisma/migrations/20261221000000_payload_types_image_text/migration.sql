-- Reduce PayloadType to image|text, preserving existing rows.
-- Old link/url rows keep their destination by folding it into content.
CREATE TYPE "PayloadType_new" AS ENUM ('image', 'text');

UPDATE "Payload"
SET "content" = COALESCE(NULLIF("content", ''), "url")
WHERE "type" IN ('link', 'text') AND "content" IS NULL AND "url" IS NOT NULL;

UPDATE "Payload"
SET "content" = "content" || E'\n' || "url"
WHERE "type" IN ('link', 'text') AND "content" IS NOT NULL AND "url" IS NOT NULL;

ALTER TABLE "Payload"
  ALTER COLUMN "type" TYPE "PayloadType_new"
  USING (
    CASE WHEN "type"::text = 'file' THEN 'image' ELSE 'text' END
  )::"PayloadType_new";

ALTER TABLE "Payload" DROP COLUMN "url";

DROP TYPE "PayloadType";
ALTER TYPE "PayloadType_new" RENAME TO "PayloadType";
