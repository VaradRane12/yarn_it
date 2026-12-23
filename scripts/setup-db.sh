#!/bin/sh
# Create the shop's tables in the self-hosted database. Run once, on the server.
set -e
psql="docker exec -i supabase-db psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres"
$psql < "$HOME/yarn_it/supabase/init.sql"
# Only the server's service key may touch the data: no anonymous access.
$psql <<'SQL'
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
NOTIFY pgrst, 'reload schema';
SQL
