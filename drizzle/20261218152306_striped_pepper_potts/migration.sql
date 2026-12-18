CREATE TYPE "event_status" AS ENUM('active', 'cancelled');--> statement-breakpoint
ALTER TYPE "notification_type" ADD VALUE 'event_cancelled' BEFORE 'invitation_accepted';--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "status" "event_status" DEFAULT 'active'::"event_status" NOT NULL;--> statement-breakpoint
CREATE INDEX "events_status_idx" ON "events" ("status");