-- CreateTable
CREATE TABLE "roles" (
    "id" SERIAL NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(500) NOT NULL DEFAULT '',
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" SERIAL NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "module" VARCHAR(64) NOT NULL,
    "label" VARCHAR(255) NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" INTEGER NOT NULL,
    "permission_id" INTEGER NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "role_id" INTEGER NOT NULL,
    "scope" VARCHAR(64) NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_profiles" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "department" VARCHAR(64) NOT NULL DEFAULT '',
    "job_title" VARCHAR(120) NOT NULL DEFAULT '',
    "branch" VARCHAR(64) NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "staff_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "actor_id" INTEGER,
    "action" VARCHAR(64) NOT NULL,
    "entity_type" VARCHAR(64) NOT NULL DEFAULT '',
    "entity_id" INTEGER,
    "summary" VARCHAR(500) NOT NULL DEFAULT '',
    "meta" JSONB,
    "ip_address" VARCHAR(45),
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applications" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "provider_profile_id" INTEGER,
    "stage" VARCHAR(32) NOT NULL DEFAULT 'submitted',
    "stage_changed_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "owner_id" INTEGER,
    "source" VARCHAR(32) NOT NULL DEFAULT 'site',
    "screening_score" INTEGER,
    "screening_notes" TEXT,
    "academy_status" VARCHAR(32) NOT NULL DEFAULT '',
    "academy_score" INTEGER,
    "academy_notes" TEXT,
    "academy_completed_at" TIMESTAMPTZ(3),
    "approved_by_id" INTEGER,
    "approved_at" TIMESTAMPTZ(3),
    "activated_at" TIMESTAMPTZ(3),
    "available_at" TIMESTAMPTZ(3),
    "rejected_reason" TEXT,
    "rejected_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_events" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "actor_id" INTEGER,
    "type" VARCHAR(32) NOT NULL,
    "from_stage" VARCHAR(32),
    "to_stage" VARCHAR(32),
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interviews" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "scheduled_at" TIMESTAMPTZ(3) NOT NULL,
    "mode" VARCHAR(32) NOT NULL DEFAULT 'sur_place',
    "location" VARCHAR(255) NOT NULL DEFAULT '',
    "interviewer_id" INTEGER,
    "status" VARCHAR(32) NOT NULL DEFAULT 'planned',
    "score" INTEGER,
    "recommendation" VARCHAR(32) NOT NULL DEFAULT '',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kyc_verifications" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "identity" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "references" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "background" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "documents" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "notes" TEXT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "verified_by_id" INTEGER,
    "verified_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3),

    CONSTRAINT "kyc_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_key_key" ON "roles"("key");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE INDEX "user_roles_role_id_idx" ON "user_roles"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_user_id_role_id_scope_key" ON "user_roles"("user_id", "role_id", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "staff_profiles_user_id_key" ON "staff_profiles"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "applications_provider_profile_id_key" ON "applications"("provider_profile_id");

-- CreateIndex
CREATE INDEX "applications_stage_idx" ON "applications"("stage");

-- CreateIndex
CREATE INDEX "applications_user_id_idx" ON "applications"("user_id");

-- CreateIndex
CREATE INDEX "application_events_application_id_idx" ON "application_events"("application_id");

-- CreateIndex
CREATE INDEX "interviews_application_id_idx" ON "interviews"("application_id");

-- CreateIndex
CREATE INDEX "interviews_scheduled_at_idx" ON "interviews"("scheduled_at");

-- CreateIndex
CREATE UNIQUE INDEX "kyc_verifications_application_id_key" ON "kyc_verifications"("application_id");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_provider_profile_id_fkey" FOREIGN KEY ("provider_profile_id") REFERENCES "provider_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_events" ADD CONSTRAINT "application_events_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_events" ADD CONSTRAINT "application_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_interviewer_id_fkey" FOREIGN KEY ("interviewer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kyc_verifications" ADD CONSTRAINT "kyc_verifications_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kyc_verifications" ADD CONSTRAINT "kyc_verifications_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Seed: profils internes et permissions (idempotent)
INSERT INTO "permissions" ("key", "module", "label") VALUES ('dashboard.view', 'dashboard', 'Voir le tableau de bord') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('recruitment.view', 'recruitment', 'Consulter les candidatures') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('recruitment.manage', 'recruitment', 'Présélection, entretiens et refus') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('recruitment.approve', 'recruitment', 'Valider les dossiers et activer les prestataires') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('compliance.view', 'compliance', 'Consulter la conformité') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('compliance.kyc', 'compliance', 'Réaliser les vérifications KYC') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('academy.manage', 'academy', 'Gérer les formations et évaluations Saa Academy') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('providers.view', 'providers', 'Consulter les prestataires') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('providers.manage', 'providers', 'Gérer les dossiers prestataires') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('clients.view', 'clients', 'Consulter les clients') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('clients.manage', 'clients', 'Gérer les clients') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('services.manage', 'services', 'Gérer le catalogue et la tarification') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('requests.view', 'requests', 'Consulter les demandes') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('requests.manage', 'requests', 'Traiter les demandes et devis') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('assignments.manage', 'assignments', 'Affecter les prestataires') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('planning.view', 'planning', 'Consulter le planning') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('planning.manage', 'planning', 'Gérer le planning et les remplacements') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('attendance.manage', 'attendance', 'Gérer les présences et absences') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('contracts.manage', 'contracts', 'Gérer les contrats') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('billing.view', 'billing', 'Consulter la facturation') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('billing.manage', 'billing', 'Gérer factures, devis et paiements') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('payroll.manage', 'payroll', 'Gérer la paie et les commissions') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('quality.manage', 'quality', 'Gérer évaluations et contrôles qualité') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('incidents.manage', 'incidents', 'Gérer litiges et incidents') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('communication.manage', 'communication', 'Notifications et messagerie') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('reports.view', 'reports', 'Statistiques et exports') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('settings.manage', 'settings', 'Utilisateurs, rôles et permissions') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "permissions" ("key", "module", "label") VALUES ('audit.view', 'audit', 'Consulter le journal d''activité') ON CONFLICT ("key") DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('super_admin', 'Super administrateur', 'Configuration globale et permissions', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'super_admin' AND p.key IN ('dashboard.view', 'recruitment.view', 'recruitment.manage', 'recruitment.approve', 'compliance.view', 'compliance.kyc', 'academy.manage', 'providers.view', 'providers.manage', 'clients.view', 'clients.manage', 'services.manage', 'requests.view', 'requests.manage', 'assignments.manage', 'planning.view', 'planning.manage', 'attendance.manage', 'contracts.manage', 'billing.view', 'billing.manage', 'payroll.manage', 'quality.manage', 'incidents.manage', 'communication.manage', 'reports.view', 'settings.manage', 'audit.view') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('direction', 'Direction générale', 'Supervision, statistiques et validations stratégiques', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'direction' AND p.key IN ('dashboard.view', 'recruitment.view', 'recruitment.approve', 'compliance.view', 'providers.view', 'clients.view', 'requests.view', 'planning.view', 'billing.view', 'reports.view', 'audit.view') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('rh', 'Ressources humaines', 'Recrutement, dossiers, contrats et présences', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'rh' AND p.key IN ('dashboard.view', 'recruitment.view', 'recruitment.manage', 'compliance.view', 'providers.view', 'providers.manage', 'contracts.manage', 'attendance.manage', 'planning.view') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('commercial', 'Commercial', 'Prospection, clients, devis et demandes', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'commercial' AND p.key IN ('dashboard.view', 'clients.view', 'clients.manage', 'requests.view', 'requests.manage', 'billing.view') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('operations', 'Responsable des opérations', 'Affectations, planning et remplacements', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'operations' AND p.key IN ('dashboard.view', 'assignments.manage', 'planning.view', 'planning.manage', 'attendance.manage', 'providers.view', 'clients.view', 'requests.view') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('comptabilite', 'Comptabilité', 'Facturation, paie et paiements', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'comptabilite' AND p.key IN ('dashboard.view', 'billing.view', 'billing.manage', 'payroll.manage', 'reports.view') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('qualite', 'Responsable qualité', 'Évaluations, incidents et contrôles', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'qualite' AND p.key IN ('dashboard.view', 'quality.manage', 'incidents.manage', 'providers.view', 'clients.view') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('academy', 'Responsable Academy', 'Formations et certifications', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'academy' AND p.key IN ('dashboard.view', 'academy.manage', 'recruitment.view', 'providers.view') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('conformite', 'Responsable conformité', 'KYC, assurances et vérifications', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'conformite' AND p.key IN ('dashboard.view', 'compliance.view', 'compliance.kyc', 'recruitment.view', 'providers.view') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('support', 'Support client', 'Assistance, tickets et réclamations', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'support' AND p.key IN ('dashboard.view', 'clients.view', 'requests.view', 'incidents.manage', 'communication.manage') ON CONFLICT DO NOTHING;
INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES ('responsable_service', 'Responsable de service', 'Supervision de sa branche uniquement', true, now()) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = 'responsable_service' AND p.key IN ('dashboard.view', 'recruitment.view', 'providers.view', 'requests.view', 'planning.view', 'attendance.manage') ON CONFLICT DO NOTHING;

-- Les administrateurs existants (hors super-admin) gardent leurs accès actuels : Direction + RH.
INSERT INTO "user_roles" ("user_id", "role_id", "scope")
SELECT u.id, r.id, '' FROM "users" u JOIN "roles" r ON r.key IN ('direction', 'rh')
WHERE u.role = 'admin' AND u.is_super_admin = false
ON CONFLICT DO NOTHING;

-- Reprise : une candidature par profil prestataire existant (aucune ressaisie).
INSERT INTO "applications" ("user_id", "provider_profile_id", "stage", "stage_changed_at", "source", "approved_at", "activated_at", "available_at", "rejected_at", "created_at", "updated_at")
SELECT p.user_id, p.id,
  CASE WHEN p.status = 'pending' THEN 'submitted' WHEN p.status = 'rejected' THEN 'rejected' ELSE 'available' END,
  COALESCE(p.updated_at, p.created_at, now()), 'site',
  CASE WHEN p.status IN ('approved', 'suspended', 'banned') THEN COALESCE(p.updated_at, now()) END,
  CASE WHEN p.status IN ('approved', 'suspended', 'banned') THEN COALESCE(p.updated_at, now()) END,
  CASE WHEN p.status IN ('approved', 'suspended', 'banned') THEN COALESCE(p.updated_at, now()) END,
  CASE WHEN p.status = 'rejected' THEN COALESCE(p.updated_at, now()) END,
  COALESCE(p.created_at, now()), now()
FROM "provider_profiles" p
WHERE NOT EXISTS (SELECT 1 FROM "applications" a WHERE a.provider_profile_id = p.id);
