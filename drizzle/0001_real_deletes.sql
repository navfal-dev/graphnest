-- Projects and pages used to be hidden when deleted. Remove those for good before the marker columns go.
DELETE FROM "projects" WHERE "deleted_at" IS NOT NULL;--> statement-breakpoint
DELETE FROM "pages" WHERE "deleted_at" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "page_ops" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "page_ops" CASCADE;--> statement-breakpoint
CREATE INDEX "assets_owner_id_index" ON "assets" USING btree ("owner_id");--> statement-breakpoint
ALTER TABLE "pages" DROP COLUMN "deleted_at";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "deleted_at";