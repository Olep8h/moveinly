# The backup container (docs/backup.md): Postgres 18's own tools (pg_dump, pg_restore, psql and
# a server for the test restore), Node to run the job (scripts/backup/run.ts, bundled into
# run.mjs by scripts/backup/bundle.ts) and age 1.4 built from its source.
# Wrangler builds it for linux/amd64 on `pnpm backup:container:deploy`; `pnpm backup:container:rehearse` builds it
# for the Mac it runs on.

# age, built from source: the Go checksum database vouches for the module.
FROM golang:1.27-trixie AS age
RUN GOBIN=/out go install filippo.io/age/cmd/age@v1.4.0

# Node 24 on the same Debian as the Postgres image.
FROM node:24-trixie-slim AS node

FROM postgres:18-trixie
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=age /out/age /usr/local/bin/age
COPY run.mjs /backup/run.mjs
# Not the image's server entrypoint: the job starts its own throwaway server when it needs one.
ENTRYPOINT ["node", "/backup/run.mjs"]
