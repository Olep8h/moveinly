// Version checks: `pg_dump` must be of the server's major version, `age` 1.3 or newer.

/** The major version in `pg_dump --version` ("pg_dump (PostgreSQL) 18.1 (Debian 18.1-1.pgdg13+2)"). */
export function clientMajor(output: string): number | null {
  const match = /\(PostgreSQL\)\s+(\d+)(?:\.\d+)?/.exec(output)
  return match ? Number(match[1]) : null
}

/** The major version in `server_version_num` (180007 → 18). */
export function serverMajor(versionNum: string): number | null {
  const value = Number(versionNum.trim())
  return Number.isInteger(value) && value >= 100000
    ? Math.floor(value / 10000)
    : null
}

/** `age --version` ("v1.4.0", "1.3.1", "(devel)") as three numbers, or null. */
export function ageVersion(output: string): [number, number, number] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(output.trim())
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null
}

export function atLeast(
  version: readonly number[],
  least: readonly number[],
): boolean {
  for (let i = 0; i < least.length; i++) {
    const a = version[i] ?? 0
    if (a !== least[i]) return a > least[i]
  }
  return true
}

/** A post-quantum `age` recipient (`age1pq1…`), the kind the owner's key is (docs/PLAN.md, 7.6). */
export const isPostQuantumRecipient = (text: string): boolean =>
  /^age1pq1[02-9ac-hj-np-z]+$/.test(text.trim())
