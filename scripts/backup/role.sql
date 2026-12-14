-- The role the weekly backup (docs/backup.md) connects as: it reads every table,
-- `neon_auth`'s included, and writes nothing. Run once in the Neon SQL editor on production, as
-- `neondb_owner` (it may grant pg_read_all_data: neon_superuser holds it with the admin option).
-- Made in SQL, not in Neon's console: a role made there joins neon_superuser, which can write.
-- Put the password in yourself (a long random one); then build the direct (not "-pooler")
-- connection string and put it into the job's settings (docs/backup.md) as BACKUP_DATABASE_URL.
-- Afterwards, clear this statement from the SQL editor's history: it holds the password.

CREATE ROLE backup_reader WITH LOGIN PASSWORD 'replace-with-a-long-random-password' CONNECTION LIMIT 2;

-- SELECT on every table and sequence and USAGE on every schema, also those made later.
GRANT pg_read_all_data TO backup_reader;

-- A second lock: its transactions are read-only unless it asks otherwise (it cannot write anyway).
ALTER ROLE backup_reader SET default_transaction_read_only = on;
