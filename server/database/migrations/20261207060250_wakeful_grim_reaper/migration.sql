CREATE TABLE "instance_metrics" (
	"service_id" text,
	"time" timestamp,
	"pod" text,
	"server" text NOT NULL,
	"cpu" real NOT NULL,
	"cores" real NOT NULL,
	"memory" bigint NOT NULL,
	"network_in" real,
	"network_out" real,
	CONSTRAINT "instance_metrics_pkey" PRIMARY KEY("service_id","time","pod")
);
--> statement-breakpoint
ALTER TABLE "instance_metrics" ADD CONSTRAINT "instance_metrics_service_id_services_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE CASCADE;