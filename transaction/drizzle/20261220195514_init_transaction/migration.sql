CREATE TYPE "transaction_status_enum" AS ENUM('IN_PROGRESS', 'COMPLETED', 'FAILED');--> statement-breakpoint
CREATE TYPE "transaction_type_enum" AS ENUM('WITHDRAWAL', 'DEPOSIT', 'TRANSFER');--> statement-breakpoint
CREATE TABLE "transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" varchar NOT NULL,
	"amount" bigint NOT NULL,
	"type" "transaction_type_enum" NOT NULL,
	"status" "transaction_status_enum" DEFAULT 'IN_PROGRESS'::"transaction_status_enum" NOT NULL,
	"transfer_id" uuid,
	"paired_transaction_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "transaction_user_created_idx" ON "transaction" ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "transaction_transfer_id_idx" ON "transaction" ("transfer_id");