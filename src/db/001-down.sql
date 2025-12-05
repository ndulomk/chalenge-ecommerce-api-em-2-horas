ALTER TABLE "activity_logs" DROP CONSTRAINT IF EXISTS "activity_logs_user_id_users_id_fk";
ALTER TABLE "activity_logs" DROP CONSTRAINT IF EXISTS "activity_logs_session_id_sessoes_usuarios_id_fk";

ALTER TABLE "sessoes_usuarios" DROP CONSTRAINT IF EXISTS "sessoes_usuarios_user_id_users_id_fk";

ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_role_id_roles_id_fk";

DROP INDEX IF EXISTS "idx_user_id";
DROP INDEX IF EXISTS "idx_activity_type";
DROP INDEX IF EXISTS "idx_entity_type_entity_id";
DROP INDEX IF EXISTS "idx_created_at";
DROP INDEX IF EXISTS "idx_session_id";
DROP INDEX IF EXISTS "roles_nome_idx";
DROP INDEX IF EXISTS "sessoes_token_idx";
DROP INDEX IF EXISTS "users_email_idx";

DROP TABLE IF EXISTS "activity_logs" CASCADE;
DROP TABLE IF EXISTS "roles" CASCADE;
DROP TABLE IF EXISTS "sessoes_usuarios" CASCADE;
DROP TABLE IF EXISTS "users" CASCADE;

DROP FUNCTION IF EXISTS uuid_generate_v7();