ALTER TABLE "services" ADD COLUMN "deployed_instances" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
UPDATE "services" SET "deployed_instances" = "instances";
