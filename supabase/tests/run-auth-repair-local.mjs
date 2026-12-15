import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(new URL("../../node_modules/.playfinder-db-check/runner.cjs", import.meta.url));
const { PGlite } = require("@electric-sql/pglite");
const { postgis } = require("@electric-sql/pglite-postgis");
const { btree_gist } = require("@electric-sql/pglite/contrib/btree_gist");
const { pgcrypto } = require("@electric-sql/pglite/contrib/pgcrypto");
const db = new PGlite({ extensions: { postgis, btree_gist, pgcrypto } });
try {
  await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth,public TO anon,authenticated;`);
  const directory = new URL("../migrations/", import.meta.url);
  const files = (await readdir(directory)).filter((name) => /^\d{3}_.*\.sql$/.test(name) && Number(name.slice(0, 3)) <= 16).sort();
  if (files.length !== 16) throw new Error("Expected unchanged 001–015 and forward migration 016");
  for (const file of files.slice(0, 15)) await db.exec(await readFile(new URL(file, directory), "utf8"));
  await db.exec(`INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
    ('c2000000-0000-4000-8000-000000000001','legacy@example.test',now(),'{"registration_role":"owner","account_name":"Legacy synthetic business","display_name":"Legacy synthetic owner"}')`);
  await db.exec(await readFile(new URL(files[15], directory), "utf8"));
  await db.exec(`DO $$ BEGIN ASSERT (SELECT role_key = 'owner' FROM public.profiles WHERE id = 'c2000000-0000-4000-8000-000000000001');
    ASSERT NOT EXISTS (SELECT 1 FROM public.owner_applications WHERE user_id = 'c2000000-0000-4000-8000-000000000001'); END $$;`);
  await db.exec(await readFile(new URL("owner_application_approval.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("017_authenticated_pending_facility_previews.sql", directory), "utf8"));
  await db.exec(await readFile(new URL("pending_facility_previews.sql", import.meta.url), "utf8"));
  console.log("PASS: disposable PostgreSQL 001–017, existing Owner preservation, pending applications, role isolation, verified approval, rejection, audit, facility persistence, and twenty synthetic pending previews with public exclusion.");
} catch (error) {
  console.error(error.code, error.message, error.where ?? "");
  process.exitCode = 1;
} finally { await db.close(); }
