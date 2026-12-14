import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";

// The isolated test dependencies are installed under node_modules as described in the report.
const require = createRequire(new URL("../../node_modules/.playfinder-db-check/runner.cjs", import.meta.url));
const { PGlite } = require("@electric-sql/pglite");
const { postgis } = require("@electric-sql/pglite-postgis");
const { btree_gist } = require("@electric-sql/pglite/contrib/btree_gist");
const { pgcrypto } = require("@electric-sql/pglite/contrib/pgcrypto");
const migrationDir = new URL("../migrations/", import.meta.url);
const migrations = (await readdir(migrationDir)).filter((name) => /^\d{3}_.*\.sql$/.test(name)).sort();
if (migrations.length !== 10 ||
    migrations.some((name, index) => !name.startsWith(`${String(index + 1).padStart(3, "0")}_`))) {
  throw new Error("Expected exactly one migration for each version 001 through 010");
}

for (const mode of ["strict", "inherited", "historical", "extension-schema"]) {
  const db = new PGlite({ extensions: { postgis, btree_gist, pgcrypto } });
  try {
    await db.exec(`
      CREATE ROLE anon NOLOGIN;
      CREATE ROLE authenticated NOLOGIN;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, raw_user_meta_data jsonb);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      GRANT USAGE ON SCHEMA auth, public TO anon, authenticated;
    `);
    if (mode === "extension-schema") {
      await db.exec(`
        CREATE SCHEMA rehearsal_extensions;
        CREATE EXTENSION postgis WITH SCHEMA rehearsal_extensions;
        CREATE EXTENSION pgcrypto WITH SCHEMA rehearsal_extensions;
        CREATE EXTENSION btree_gist WITH SCHEMA rehearsal_extensions;
        GRANT USAGE ON SCHEMA rehearsal_extensions TO anon, authenticated;
        SET search_path = public, rehearsal_extensions;
      `);
    }
    if (mode === "inherited" || mode === "historical") {
      await db.exec(
        "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated",
      );
    }
    const historical = mode === "historical";
    for (const migration of historical ? migrations.slice(0, 7) : migrations) {
      if (mode === "inherited" && migration.startsWith("008")) {
        await db.exec(`
          GRANT SELECT (private_phone) ON public.profiles TO authenticated;
          GRANT SELECT (description) ON public.matches TO PUBLIC;
        `);
      }
      await db.exec(await readFile(new URL(migration, migrationDir), "utf8"));
    }
    const file = historical ? "account_and_privacy.sql" : "phase_1_authorization.sql";
    await db.exec(await readFile(new URL(file, import.meta.url), "utf8"));
    console.log(`${mode}: ${file} passed`);
    if (!historical) {
      await db.exec(await readFile(new URL("owner_facility_persistence.sql", import.meta.url), "utf8"));
      console.log(`${mode}: owner_facility_persistence.sql passed`);
    }
  } catch (error) {
    console.error(mode, error.code, error.message, error.where ?? "");
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}
