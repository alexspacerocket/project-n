CREATE TABLE "processed_transactions" (
	"transaction_id" uuid PRIMARY KEY,
	"status" varchar(20) NOT NULL,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"user_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"phone" varchar(20) NOT NULL,
	"login" varchar(20) NOT NULL,
	"first_name" varchar NOT NULL,
	"last_name" varchar NOT NULL,
	"password_hash" varchar NOT NULL,
	"password_salt" varchar NOT NULL,
	"balance" bigint DEFAULT 0 NOT NULL,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "user_login_active_uidx" ON "user" ("login") WHERE "is_deleted" = false;--> statement-breakpoint
CREATE UNIQUE INDEX "user_phone_active_uidx" ON "user" ("phone") WHERE "is_deleted" = false;--> statement-breakpoint
CREATE INDEX "user_login_phone_idx" ON "user" ("login","phone");