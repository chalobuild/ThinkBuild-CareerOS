import { sql, type Kysely } from "kysely";

import type { PlatformDatabase } from "../../database";

export async function up(db: Kysely<PlatformDatabase>): Promise<void> {
  await sql`
    ALTER TABLE identities
      ADD COLUMN IF NOT EXISTS first_name text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS last_name text NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS avatar_url text NOT NULL DEFAULT '';
  `.execute(db);
}

export async function down(_db: Kysely<PlatformDatabase>): Promise<void> {
  // No-op: columns are part of the base identities schema
}
