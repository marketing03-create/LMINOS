CREATE TABLE "tiktok_dm_connectors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"connection_id" uuid NOT NULL,
	"webhook_key" text NOT NULL,
	"channel_id" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_event_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tiktok_dm_connectors_account_uq" UNIQUE("account_id"),
	CONSTRAINT "tiktok_dm_connectors_key_uq" UNIQUE("webhook_key")
);
--> statement-breakpoint
ALTER TABLE "tiktok_dm_connectors" ADD CONSTRAINT "tiktok_dm_connectors_account_id_tiktok_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."tiktok_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tiktok_dm_connectors" ADD CONSTRAINT "tiktok_dm_connectors_connection_id_wati_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."wati_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- RLS on, no policies — only the app's own role reads this (same as 0049).
ALTER TABLE "tiktok_dm_connectors" ENABLE ROW LEVEL SECURITY;
