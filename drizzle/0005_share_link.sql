ALTER TABLE "event" ADD COLUMN "share_token" text;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "is_shared" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_share_token_unique" UNIQUE("share_token");