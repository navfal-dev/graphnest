ALTER TABLE "pages" ALTER COLUMN "graph_settings" SET DEFAULT '{"directedByDefault":false,"showWeights":false,"drift":false}'::jsonb;--> statement-breakpoint
-- Pages saved so far only had drifting on because it used to be the default.
UPDATE "pages" SET "graph_settings" = jsonb_set("graph_settings", '{drift}', 'false');
