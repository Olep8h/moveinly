-- The role the catalogue's GitHub Actions jobs connect as: it can read and write the
-- catalogue tables and nothing else, so a leaked secret does not expose the users' projects.
-- Run once in the Neon SQL editor (as the database owner), after `pnpm db:migrate` created the tables.
-- Put the password in yourself; then build this role's connection string and store it as the
-- GitHub Actions secret CATALOGUE_DATABASE_URL.

CREATE ROLE catalogue_writer WITH LOGIN PASSWORD 'replace-with-a-long-random-password';

GRANT USAGE ON SCHEMA public TO catalogue_writer;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON catalogue_products, catalogue_page_sizes, catalogue_imports,
    catalogue_style_scores, catalogue_style_stats
  TO catalogue_writer;
-- Migration 0006 grants the two style tables itself where the role already exists.
