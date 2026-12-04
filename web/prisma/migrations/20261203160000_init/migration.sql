-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "full_name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "email_verified_at" TIMESTAMPTZ(3),
    "password" VARCHAR(255),
    "phone" VARCHAR(255) NOT NULL DEFAULT '',
    "commune" VARCHAR(255) NOT NULL DEFAULT '',
    "address" VARCHAR(500) NOT NULL DEFAULT '',
    "role" VARCHAR(32) NOT NULL DEFAULT 'client',
    "is_super_admin" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_access_tokens" (
    "id" SERIAL NOT NULL,
    "tokenable_type" VARCHAR(255) NOT NULL DEFAULT 'App\Models\User',
    "tokenable_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "token" VARCHAR(64) NOT NULL,
    "abilities" TEXT,
    "last_used_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "personal_access_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "email" VARCHAR(255) NOT NULL,
    "token" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(3),

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("email")
);

-- CreateTable
CREATE TABLE "provider_profiles" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "reference" VARCHAR(32),
    "seal" VARCHAR(32),
    "status" VARCHAR(32) NOT NULL DEFAULT 'pending',
    "domain" VARCHAR(255) NOT NULL DEFAULT '',
    "metier" VARCHAR(255) NOT NULL DEFAULT '',
    "initials" VARCHAR(8) NOT NULL DEFAULT '',
    "gender" VARCHAR(8) NOT NULL DEFAULT '',
    "level" VARCHAR(32) NOT NULL DEFAULT 'Vérifié',
    "rating" DECIMAL(3,1) NOT NULL DEFAULT 0,
    "reviews" INTEGER NOT NULL DEFAULT 0,
    "experience" INTEGER NOT NULL DEFAULT 0,
    "languages" JSONB,
    "price" JSONB,
    "availability" VARCHAR(32) NOT NULL DEFAULT 'planning',
    "slots" JSONB,
    "licence" JSONB,
    "skills" JSONB,
    "trainings" JSONB,
    "missions" INTEGER NOT NULL DEFAULT 0,
    "hours" INTEGER NOT NULL DEFAULT 0,
    "since" VARCHAR(16) NOT NULL DEFAULT '',
    "verified_at" VARCHAR(16) NOT NULL DEFAULT '',
    "next_check" VARCHAR(16) NOT NULL DEFAULT '',
    "reviews_list" JSONB,
    "bio" TEXT,
    "zones" JSONB,
    "last_name" VARCHAR(255) NOT NULL DEFAULT '',
    "middle_name" VARCHAR(255) NOT NULL DEFAULT '',
    "first_name" VARCHAR(255) NOT NULL DEFAULT '',
    "marital_status" VARCHAR(32) NOT NULL DEFAULT '',
    "birth_place" VARCHAR(255) NOT NULL DEFAULT '',
    "birth_date" DATE,
    "religion" VARCHAR(64) NOT NULL DEFAULT '',
    "id_type" VARCHAR(32) NOT NULL DEFAULT '',
    "id_issued_at" DATE,
    "id_expires_at" DATE,
    "emergency_name" VARCHAR(255) NOT NULL DEFAULT '',
    "emergency_phone" VARCHAR(50) NOT NULL DEFAULT '',
    "emergency_relation" VARCHAR(32) NOT NULL DEFAULT '',
    "application_documents" JSONB,
    "payout_method" VARCHAR(32) NOT NULL DEFAULT 'mobile_money',
    "payout_account" VARCHAR(120) NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "provider_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" SERIAL NOT NULL,
    "reference" VARCHAR(255) NOT NULL,
    "client_id" INTEGER NOT NULL,
    "provider_profile_id" INTEGER,
    "domain" VARCHAR(255) NOT NULL DEFAULT '',
    "metier" VARCHAR(255) NOT NULL DEFAULT '',
    "commune" VARCHAR(255) NOT NULL DEFAULT '',
    "address" VARCHAR(255),
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "frequency" VARCHAR(255) NOT NULL DEFAULT '',
    "desired_date" DATE,
    "need" TEXT,
    "status" VARCHAR(32) NOT NULL DEFAULT 'nouvelle',
    "amount" INTEGER NOT NULL DEFAULT 0,
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" SERIAL NOT NULL,
    "reference" VARCHAR(255) NOT NULL,
    "client_id" INTEGER NOT NULL,
    "order_id" INTEGER,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "method" VARCHAR(32) NOT NULL DEFAULT 'mobile_money',
    "status" VARCHAR(32) NOT NULL DEFAULT 'en_attente',
    "note" VARCHAR(255) NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_payouts" (
    "id" SERIAL NOT NULL,
    "reference" VARCHAR(32) NOT NULL,
    "provider_profile_id" INTEGER NOT NULL,
    "order_id" INTEGER,
    "gross_amount" INTEGER NOT NULL DEFAULT 0,
    "commission" INTEGER NOT NULL DEFAULT 0,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "method" VARCHAR(32) NOT NULL DEFAULT 'mobile_money',
    "status" VARCHAR(32) NOT NULL DEFAULT 'a_verser',
    "transaction_ref" VARCHAR(120) NOT NULL DEFAULT '',
    "note" VARCHAR(500) NOT NULL DEFAULT '',
    "paid_at" TIMESTAMPTZ(3),
    "created_by" INTEGER,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "provider_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "thread" VARCHAR(64) NOT NULL DEFAULT 'support',
    "body" TEXT NOT NULL,
    "from_staff" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT,
    "type" VARCHAR(32) NOT NULL DEFAULT 'info',
    "link" VARCHAR(255) NOT NULL DEFAULT '',
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_trips" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "provider_profile_id" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'en_route',
    "started_at" TIMESTAMPTZ(3),
    "arrived_at" TIMESTAMPTZ(3),
    "ended_at" TIMESTAMPTZ(3),
    "last_latitude" DECIMAL(10,7),
    "last_longitude" DECIMAL(10,7),
    "last_accuracy" SMALLINT,
    "last_heading" SMALLINT,
    "last_speed" DECIMAL(6,2),
    "last_position_at" TIMESTAMPTZ(3),
    "points_count" INTEGER NOT NULL DEFAULT 0,
    "distance_meters" INTEGER,
    "eta_seconds" INTEGER,
    "route_source" VARCHAR(16),
    "route_from_latitude" DECIMAL(10,7),
    "route_from_longitude" DECIMAL(10,7),
    "route_computed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "order_trips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_trip_points" (
    "id" SERIAL NOT NULL,
    "order_trip_id" INTEGER NOT NULL,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "accuracy" SMALLINT,
    "heading" SMALLINT,
    "speed" DECIMAL(6,2),
    "recorded_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "order_trip_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_favorites" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "type" VARCHAR(16) NOT NULL,
    "target" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "client_favorites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" SERIAL NOT NULL,
    "created_by" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "notes" TEXT,
    "location" VARCHAR(255) NOT NULL DEFAULT '',
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3),
    "attendee_name" VARCHAR(255) NOT NULL DEFAULT '',
    "attendee_email" VARCHAR(255) NOT NULL DEFAULT '',
    "reminder_enabled" BOOLEAN NOT NULL DEFAULT true,
    "remind_minutes_before" INTEGER NOT NULL DEFAULT 60,
    "remind_at" TIMESTAMPTZ(3),
    "reminder_sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mission_notes" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "created_by" INTEGER NOT NULL,
    "type" VARCHAR(32) NOT NULL,
    "severity" VARCHAR(16) NOT NULL DEFAULT 'info',
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "mission_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_logs" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "email" VARCHAR(255) NOT NULL,
    "role" VARCHAR(32),
    "success" BOOLEAN NOT NULL DEFAULT true,
    "ip_address" VARCHAR(45),
    "user_agent" TEXT,
    "method" VARCHAR(32) NOT NULL DEFAULT 'password',
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "login_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_tariffs" (
    "id" SERIAL NOT NULL,
    "domain" VARCHAR(64) NOT NULL,
    "service_name" VARCHAR(255) NOT NULL,
    "unit" VARCHAR(32) NOT NULL DEFAULT 'forfait',
    "unit_label" VARCHAR(255) NOT NULL DEFAULT '',
    "duration_label" VARCHAR(255) NOT NULL DEFAULT '',
    "amount_min" INTEGER NOT NULL DEFAULT 0,
    "amount_max" INTEGER,
    "currency" VARCHAR(8) NOT NULL DEFAULT 'CDF',
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "service_tariffs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_requests" (
    "id" SERIAL NOT NULL,
    "reference" VARCHAR(255) NOT NULL,
    "service" VARCHAR(255) NOT NULL,
    "commune" VARCHAR(255) NOT NULL,
    "frequency" VARCHAR(255) NOT NULL DEFAULT '',
    "desired_date" DATE,
    "due_date" DATE,
    "first_name" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "address" TEXT,
    "need" TEXT NOT NULL,
    "provider_reference" VARCHAR(255),
    "status" VARCHAR(32) NOT NULL DEFAULT 'nouvelle',
    "source" VARCHAR(32) NOT NULL DEFAULT 'web',
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_requests" (
    "id" SERIAL NOT NULL,
    "reference" VARCHAR(255) NOT NULL,
    "company" VARCHAR(255) NOT NULL,
    "contact_name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(255) NOT NULL,
    "need_type" VARCHAR(255) NOT NULL,
    "duration" VARCHAR(255) NOT NULL DEFAULT '',
    "location" VARCHAR(255) NOT NULL DEFAULT '',
    "start_date" DATE,
    "message" TEXT,
    "positions" JSONB,
    "status" VARCHAR(32) NOT NULL DEFAULT 'nouvelle',
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "quote_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_availability_slots" (
    "id" SERIAL NOT NULL,
    "provider_profile_id" INTEGER NOT NULL,
    "weekday" SMALLINT NOT NULL,
    "start_time" VARCHAR(5) NOT NULL,
    "end_time" VARCHAR(5) NOT NULL,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "provider_availability_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_reviews" (
    "id" SERIAL NOT NULL,
    "provider_profile_id" INTEGER NOT NULL,
    "order_id" INTEGER,
    "client_id" INTEGER,
    "rating" SMALLINT NOT NULL,
    "body" TEXT,
    "author_name" VARCHAR(255) NOT NULL DEFAULT '',
    "status" VARCHAR(32) NOT NULL DEFAULT 'published',
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "provider_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_settings" (
    "id" SERIAL NOT NULL,
    "key" VARCHAR(255) NOT NULL,
    "value" TEXT,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE UNIQUE INDEX "personal_access_tokens_token_key" ON "personal_access_tokens"("token");

-- CreateIndex
CREATE INDEX "personal_access_tokens_tokenable_type_tokenable_id_idx" ON "personal_access_tokens"("tokenable_type", "tokenable_id");

-- CreateIndex
CREATE INDEX "personal_access_tokens_expires_at_idx" ON "personal_access_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "provider_profiles_user_id_key" ON "provider_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "provider_profiles_reference_key" ON "provider_profiles"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "provider_profiles_seal_key" ON "provider_profiles"("seal");

-- CreateIndex
CREATE INDEX "provider_profiles_status_idx" ON "provider_profiles"("status");

-- CreateIndex
CREATE INDEX "provider_profiles_domain_idx" ON "provider_profiles"("domain");

-- CreateIndex
CREATE UNIQUE INDEX "orders_reference_key" ON "orders"("reference");

-- CreateIndex
CREATE INDEX "orders_client_id_status_idx" ON "orders"("client_id", "status");

-- CreateIndex
CREATE INDEX "orders_provider_profile_id_status_idx" ON "orders"("provider_profile_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payments_reference_key" ON "payments"("reference");

-- CreateIndex
CREATE INDEX "payments_client_id_status_idx" ON "payments"("client_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "provider_payouts_reference_key" ON "provider_payouts"("reference");

-- CreateIndex
CREATE INDEX "provider_payouts_provider_profile_id_status_idx" ON "provider_payouts"("provider_profile_id", "status");

-- CreateIndex
CREATE INDEX "provider_payouts_status_created_at_idx" ON "provider_payouts"("status", "created_at");

-- CreateIndex
CREATE INDEX "messages_user_id_thread_idx" ON "messages"("user_id", "thread");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_idx" ON "notifications"("user_id", "read_at");

-- CreateIndex
CREATE INDEX "order_trips_order_id_status_idx" ON "order_trips"("order_id", "status");

-- CreateIndex
CREATE INDEX "order_trips_status_last_position_at_idx" ON "order_trips"("status", "last_position_at");

-- CreateIndex
CREATE INDEX "order_trips_provider_profile_id_status_idx" ON "order_trips"("provider_profile_id", "status");

-- CreateIndex
CREATE INDEX "order_trip_points_order_trip_id_recorded_at_idx" ON "order_trip_points"("order_trip_id", "recorded_at");

-- CreateIndex
CREATE INDEX "client_favorites_user_id_type_idx" ON "client_favorites"("user_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "client_favorites_user_id_type_target_key" ON "client_favorites"("user_id", "type", "target");

-- CreateIndex
CREATE INDEX "appointments_starts_at_idx" ON "appointments"("starts_at");

-- CreateIndex
CREATE INDEX "appointments_remind_at_reminder_sent_at_idx" ON "appointments"("remind_at", "reminder_sent_at");

-- CreateIndex
CREATE INDEX "mission_notes_order_id_type_idx" ON "mission_notes"("order_id", "type");

-- CreateIndex
CREATE INDEX "login_logs_email_idx" ON "login_logs"("email");

-- CreateIndex
CREATE INDEX "login_logs_created_at_idx" ON "login_logs"("created_at");

-- CreateIndex
CREATE INDEX "service_tariffs_domain_is_active_idx" ON "service_tariffs"("domain", "is_active");

-- CreateIndex
CREATE INDEX "service_tariffs_domain_service_name_idx" ON "service_tariffs"("domain", "service_name");

-- CreateIndex
CREATE UNIQUE INDEX "service_requests_reference_key" ON "service_requests"("reference");

-- CreateIndex
CREATE INDEX "service_requests_status_idx" ON "service_requests"("status");

-- CreateIndex
CREATE INDEX "service_requests_created_at_idx" ON "service_requests"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "quote_requests_reference_key" ON "quote_requests"("reference");

-- CreateIndex
CREATE INDEX "quote_requests_status_idx" ON "quote_requests"("status");

-- CreateIndex
CREATE INDEX "quote_requests_created_at_idx" ON "quote_requests"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "provider_availability_unique" ON "provider_availability_slots"("provider_profile_id", "weekday", "start_time", "end_time");

-- CreateIndex
CREATE UNIQUE INDEX "provider_reviews_order_id_key" ON "provider_reviews"("order_id");

-- CreateIndex
CREATE INDEX "provider_reviews_provider_profile_id_status_idx" ON "provider_reviews"("provider_profile_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "platform_settings_key_key" ON "platform_settings"("key");

-- AddForeignKey
ALTER TABLE "personal_access_tokens" ADD CONSTRAINT "personal_access_tokens_tokenable_id_fkey" FOREIGN KEY ("tokenable_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_profiles" ADD CONSTRAINT "provider_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_provider_profile_id_fkey" FOREIGN KEY ("provider_profile_id") REFERENCES "provider_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_payouts" ADD CONSTRAINT "provider_payouts_provider_profile_id_fkey" FOREIGN KEY ("provider_profile_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_payouts" ADD CONSTRAINT "provider_payouts_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_payouts" ADD CONSTRAINT "provider_payouts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_trips" ADD CONSTRAINT "order_trips_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_trips" ADD CONSTRAINT "order_trips_provider_profile_id_fkey" FOREIGN KEY ("provider_profile_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_trip_points" ADD CONSTRAINT "order_trip_points_order_trip_id_fkey" FOREIGN KEY ("order_trip_id") REFERENCES "order_trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_favorites" ADD CONSTRAINT "client_favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_notes" ADD CONSTRAINT "mission_notes_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_notes" ADD CONSTRAINT "mission_notes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "login_logs" ADD CONSTRAINT "login_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_availability_slots" ADD CONSTRAINT "provider_availability_slots_provider_profile_id_fkey" FOREIGN KEY ("provider_profile_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_reviews" ADD CONSTRAINT "provider_reviews_provider_profile_id_fkey" FOREIGN KEY ("provider_profile_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_reviews" ADD CONSTRAINT "provider_reviews_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_reviews" ADD CONSTRAINT "provider_reviews_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

