CREATE TYPE "public"."inventory_base_unit" AS ENUM('g', 'ml', 'pcs');--> statement-breakpoint
CREATE TYPE "public"."inventory_movement_type" AS ENUM('STOCK_IN', 'PREP_OUT', 'PREP_IN', 'WASTE', 'OPNAME_ADJUSTMENT', 'SALE_DEDUCTION');--> statement-breakpoint
CREATE TYPE "public"."inventory_payment_status" AS ENUM('PAID', 'UNPAID');--> statement-breakpoint
CREATE TABLE "catalogue_ingredient" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"material_name" varchar(255) NOT NULL,
	"quantity" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalogue_product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"image_url" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_invoice" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pos_offline_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"device_id" text NOT NULL,
	"shift_name" text NOT NULL,
	"offline_at" timestamp NOT NULL,
	"reconnected_at" timestamp,
	"reason" text DEFAULT 'Tidak ada sinyal (Heartbeat Timeout)' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pos_shift_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"shift_name" text NOT NULL,
	"opened_at" timestamp NOT NULL,
	"device_id" text NOT NULL,
	"status" text DEFAULT 'ONLINE' NOT NULL,
	"last_seen_at" timestamp DEFAULT now() NOT NULL,
	"offline_at" timestamp,
	"synced_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "pos_shift_logs_session_id_unique" UNIQUE("session_id")
);
--> statement-breakpoint
CREATE TABLE "pos_order_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"session_id" text NOT NULL,
	"device_id" text NOT NULL,
	"shift_name" text NOT NULL,
	"order_number" integer NOT NULL,
	"table_name" text NOT NULL,
	"guest_count" integer DEFAULT 0 NOT NULL,
	"status" text NOT NULL,
	"grand_total" integer DEFAULT 0 NOT NULL,
	"ordered_at" timestamp NOT NULL,
	"received_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "pos_order_history_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
CREATE TABLE "pos_order_history_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"title" text NOT NULL,
	"quantity" integer NOT NULL,
	"price" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(128) NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_ingredients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sku" varchar(64) NOT NULL,
	"name" varchar(255) NOT NULL,
	"category_id" uuid,
	"base_unit" "inventory_base_unit" NOT NULL,
	"current_stock" numeric(15, 4) DEFAULT '0' NOT NULL,
	"average_cost_per_base_unit" numeric(15, 6) DEFAULT '0' NOT NULL,
	"min_stock_alert" numeric(15, 4) DEFAULT '0' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_ingredients_current_stock_non_negative" CHECK ("inventory_ingredients"."current_stock" >= 0),
	CONSTRAINT "inventory_ingredients_avg_cost_non_negative" CHECK ("inventory_ingredients"."average_cost_per_base_unit" >= 0),
	CONSTRAINT "inventory_ingredients_min_stock_non_negative" CHECK ("inventory_ingredients"."min_stock_alert" >= 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_prep_batch_inputs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"quantity_base" numeric(15, 4) NOT NULL,
	"unit_cost_snapshot" numeric(15, 6) NOT NULL,
	"total_cost" numeric(15, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_prep_batch_inputs_qty_positive" CHECK ("inventory_prep_batch_inputs"."quantity_base" > 0),
	CONSTRAINT "inventory_prep_batch_inputs_unit_cost_non_negative" CHECK ("inventory_prep_batch_inputs"."unit_cost_snapshot" >= 0),
	CONSTRAINT "inventory_prep_batch_inputs_total_cost_non_negative" CHECK ("inventory_prep_batch_inputs"."total_cost" >= 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_prep_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_code" varchar(64) NOT NULL,
	"output_ingredient_id" uuid NOT NULL,
	"output_qty" numeric(15, 4) NOT NULL,
	"input_total_cost" numeric(15, 2) DEFAULT '0' NOT NULL,
	"output_unit_cost" numeric(15, 6) DEFAULT '0' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_prep_batches_output_qty_positive" CHECK ("inventory_prep_batches"."output_qty" > 0),
	CONSTRAINT "inventory_prep_batches_input_cost_non_negative" CHECK ("inventory_prep_batches"."input_total_cost" >= 0),
	CONSTRAINT "inventory_prep_batches_output_cost_non_negative" CHECK ("inventory_prep_batches"."output_unit_cost" >= 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_purchase_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"unit_name" varchar(128) NOT NULL,
	"conversion_factor" numeric(15, 4) NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"last_purchase_price" numeric(15, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_purchase_units_factor_positive" CHECK ("inventory_purchase_units"."conversion_factor" > 0),
	CONSTRAINT "inventory_purchase_units_last_price_non_negative" CHECK ("inventory_purchase_units"."last_purchase_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_stock_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"movement_type" "inventory_movement_type" NOT NULL,
	"input_qty" numeric(15, 4) NOT NULL,
	"input_unit_name" varchar(128) NOT NULL,
	"purchase_unit_id" uuid,
	"vendor_id" uuid,
	"payment_status" "inventory_payment_status",
	"conversion_factor_snapshot" numeric(15, 4) DEFAULT '1' NOT NULL,
	"base_qty_delta" numeric(15, 4) NOT NULL,
	"total_cost" numeric(15, 2) DEFAULT '0' NOT NULL,
	"unit_cost_snapshot" numeric(15, 6) DEFAULT '0' NOT NULL,
	"stock_before" numeric(15, 4) NOT NULL,
	"stock_after" numeric(15, 4) NOT NULL,
	"average_cost_after" numeric(15, 6) NOT NULL,
	"reference" varchar(128),
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_stock_movements_input_qty_positive" CHECK ("inventory_stock_movements"."input_qty" > 0),
	CONSTRAINT "inventory_stock_movements_factor_positive" CHECK ("inventory_stock_movements"."conversion_factor_snapshot" > 0),
	CONSTRAINT "inventory_stock_movements_delta_non_zero" CHECK ("inventory_stock_movements"."base_qty_delta" <> 0),
	CONSTRAINT "inventory_stock_movements_total_cost_non_negative" CHECK ("inventory_stock_movements"."total_cost" >= 0),
	CONSTRAINT "inventory_stock_movements_unit_cost_non_negative" CHECK ("inventory_stock_movements"."unit_cost_snapshot" >= 0),
	CONSTRAINT "inventory_stock_movements_stock_before_non_negative" CHECK ("inventory_stock_movements"."stock_before" >= 0),
	CONSTRAINT "inventory_stock_movements_stock_after_non_negative" CHECK ("inventory_stock_movements"."stock_after" >= 0),
	CONSTRAINT "inventory_stock_movements_avg_cost_non_negative" CHECK ("inventory_stock_movements"."average_cost_after" >= 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_stock_opname_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"opname_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"system_qty" numeric(15, 4) NOT NULL,
	"counted_qty" numeric(15, 4) NOT NULL,
	"delta_qty" numeric(15, 4) NOT NULL,
	"unit_cost_snapshot" numeric(15, 6) NOT NULL,
	"total_cost" numeric(15, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_stock_opname_lines_system_qty_non_negative" CHECK ("inventory_stock_opname_lines"."system_qty" >= 0),
	CONSTRAINT "inventory_stock_opname_lines_counted_qty_non_negative" CHECK ("inventory_stock_opname_lines"."counted_qty" >= 0),
	CONSTRAINT "inventory_stock_opname_lines_unit_cost_non_negative" CHECK ("inventory_stock_opname_lines"."unit_cost_snapshot" >= 0),
	CONSTRAINT "inventory_stock_opname_lines_total_cost_non_negative" CHECK ("inventory_stock_opname_lines"."total_cost" >= 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_stock_opnames" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(64) NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_vendors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"contact_person" varchar(255),
	"phone" varchar(64),
	"notes" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catalogue_ingredient" ADD CONSTRAINT "catalogue_ingredient_product_id_catalogue_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."catalogue_product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_history_items" ADD CONSTRAINT "pos_order_history_items_order_id_pos_order_history_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."pos_order_history"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_ingredients" ADD CONSTRAINT "inventory_ingredients_category_fk" FOREIGN KEY ("category_id") REFERENCES "public"."inventory_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_prep_batch_inputs" ADD CONSTRAINT "inventory_prep_batch_inputs_batch_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."inventory_prep_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_prep_batch_inputs" ADD CONSTRAINT "inventory_prep_batch_inputs_ingredient_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."inventory_ingredients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_prep_batches" ADD CONSTRAINT "inventory_prep_batches_output_fk" FOREIGN KEY ("output_ingredient_id") REFERENCES "public"."inventory_ingredients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_purchase_units" ADD CONSTRAINT "inventory_purchase_units_ingredient_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."inventory_ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_stock_movements" ADD CONSTRAINT "inventory_stock_movements_ingredient_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."inventory_ingredients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_stock_movements" ADD CONSTRAINT "inventory_stock_movements_purchase_unit_fk" FOREIGN KEY ("purchase_unit_id") REFERENCES "public"."inventory_purchase_units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_stock_movements" ADD CONSTRAINT "inventory_stock_movements_vendor_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."inventory_vendors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_stock_opname_lines" ADD CONSTRAINT "inventory_stock_opname_lines_opname_fk" FOREIGN KEY ("opname_id") REFERENCES "public"."inventory_stock_opnames"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_stock_opname_lines" ADD CONSTRAINT "inventory_stock_opname_lines_ingredient_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."inventory_ingredients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pos_order_history_session_id_idx" ON "pos_order_history" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "pos_order_history_ordered_at_idx" ON "pos_order_history" USING btree ("ordered_at");--> statement-breakpoint
CREATE INDEX "pos_order_history_items_order_id_idx" ON "pos_order_history_items" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_categories_name_unique" ON "inventory_categories" USING btree ("name");--> statement-breakpoint
CREATE INDEX "inventory_categories_active_idx" ON "inventory_categories" USING btree ("is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_ingredients_sku_unique" ON "inventory_ingredients" USING btree ("sku");--> statement-breakpoint
CREATE INDEX "inventory_ingredients_name_idx" ON "inventory_ingredients" USING btree ("name");--> statement-breakpoint
CREATE INDEX "inventory_ingredients_active_idx" ON "inventory_ingredients" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "inventory_ingredients_category_idx" ON "inventory_ingredients" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "inventory_prep_batch_inputs_batch_idx" ON "inventory_prep_batch_inputs" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "inventory_prep_batch_inputs_ingredient_idx" ON "inventory_prep_batch_inputs" USING btree ("ingredient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_prep_batch_inputs_unique" ON "inventory_prep_batch_inputs" USING btree ("batch_id","ingredient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_prep_batches_code_unique" ON "inventory_prep_batches" USING btree ("batch_code");--> statement-breakpoint
CREATE INDEX "inventory_prep_batches_output_idx" ON "inventory_prep_batches" USING btree ("output_ingredient_id");--> statement-breakpoint
CREATE INDEX "inventory_purchase_units_ingredient_idx" ON "inventory_purchase_units" USING btree ("ingredient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_purchase_units_name_unique" ON "inventory_purchase_units" USING btree ("ingredient_id","unit_name");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_purchase_units_one_default" ON "inventory_purchase_units" USING btree ("ingredient_id") WHERE "inventory_purchase_units"."is_default" = true;--> statement-breakpoint
CREATE INDEX "inventory_stock_movements_ingredient_created_idx" ON "inventory_stock_movements" USING btree ("ingredient_id","created_at");--> statement-breakpoint
CREATE INDEX "inventory_stock_movements_type_created_idx" ON "inventory_stock_movements" USING btree ("movement_type","created_at");--> statement-breakpoint
CREATE INDEX "inventory_stock_movements_purchase_unit_idx" ON "inventory_stock_movements" USING btree ("purchase_unit_id");--> statement-breakpoint
CREATE INDEX "inventory_stock_opname_lines_opname_idx" ON "inventory_stock_opname_lines" USING btree ("opname_id");--> statement-breakpoint
CREATE INDEX "inventory_stock_opname_lines_ingredient_idx" ON "inventory_stock_opname_lines" USING btree ("ingredient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_stock_opname_lines_unique" ON "inventory_stock_opname_lines" USING btree ("opname_id","ingredient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_stock_opnames_code_unique" ON "inventory_stock_opnames" USING btree ("code");--> statement-breakpoint
CREATE INDEX "inventory_stock_opnames_created_idx" ON "inventory_stock_opnames" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_vendors_name_unique" ON "inventory_vendors" USING btree ("name");--> statement-breakpoint
CREATE INDEX "inventory_vendors_active_idx" ON "inventory_vendors" USING btree ("is_active");