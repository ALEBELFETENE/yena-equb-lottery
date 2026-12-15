# Supabase database setup

## Local Supabase CLI

The repository includes the Supabase CLI configuration. With Docker Desktop
running, start the local Supabase stack from the repository root:

```powershell
npx supabase start
```

Set `DATABASE_URL` and `DIRECT_URL` in `apps/api/.env` to the local database URL
printed by the CLI (the default local database port is `54322`). Apply the
Prisma migrations, create your own first admin account interactively, and start
the apps:

```powershell
npm run db:migrate
npm run admin:create
npm run dev
```

The admin setup command asks for your phone and password in the terminal; the
password is hidden while typing. It refuses to create another admin once one
exists. On local development, you can also use **Create First Admin** on the
admin login page; that button is available only from localhost and only until
the first admin is created. Do not share the password in chat or commit it to
source control. The browser setup is disabled in production; use the terminal
command to bootstrap a hosted project.

The local Supabase Studio is available at `http://127.0.0.1:54323`. Stop the
local Supabase services with `npx supabase stop`.

## Hosted Supabase project

The API uses Prisma with PostgreSQL, so it can connect directly to a Supabase
project. Docker is not required when using Supabase.

The application accesses these tables through its Express API using the server
database connection. Row Level Security is enabled for application tables, with
no direct-client policies; do not put database credentials or Supabase secret
keys in either frontend. New tables are not automatically exposed by the local
Supabase Data API.

Customers can create an account with their name, phone number, and password,
then sign in with phone and password; no SMS OTP is required. Because phone
ownership is not verified in this flow, customers should use a number they own.
Accounts created previously through OTP without a password need a separate
verified migration before they can use password sign-in.

1. Create a Supabase project and open **Project Settings → Database → Connection
   string**.
2. Copy the **Transaction pooler** connection string into `DATABASE_URL`. Use
   port `6543` and append `?pgbouncer=true` (or `&pgbouncer=true` if the URL
   already has query parameters).
3. Copy the **Direct connection** string into `DIRECT_URL`. If your network
   cannot reach the direct database host, use the **Session pooler** string
   instead; it uses port `5432`.
4. From the repository root, create the API environment file:

   ```powershell
   Copy-Item apps\api\.env.example apps\api\.env
   notepad apps\api\.env
   ```

   Replace the Supabase URL placeholders with the connection details from the
   project dashboard. URL-encode special characters in the database password.
   Also replace the JWT and Telebirr receiver placeholders. Create the first
   admin separately with `npm run admin:create`; you do not need to put the
   admin password in `.env`.
   Set `TELEBIRR_RECEIVER_PHONE` if you want the checkout page to show the
   recipient's phone number. To offer bank transfers, set the CBE and Abyssinia
   account name and number variables in `apps/api/.env`. These payment details are
   shown to buyers; keep them out of source control and never commit `apps/api/.env`
   or share its database password.

   The API can run without payment recipient details configured, but checkout will
   remain disabled until at least one valid payment method is configured.

   At checkout, buyers choose a configured method, pay the exact order amount,
   and upload a screenshot with an optional transaction reference. In the admin
   app's **Orders** page, open the **Needs Review** filter to inspect proofs, then
   approve a valid payment to issue tickets or reject it. Raffles cannot be drawn
   or cancelled while submitted proofs are awaiting a decision.

   The uploaded proof is stored under `UPLOAD_DIR` on the API host; use persistent
   private storage in production and ensure only authorized admins can view it.

5. Apply the committed Prisma migrations and create the first admin:

   ```powershell
   npm run db:migrate
   npm run admin:create
   ```

6. Start the API and frontends:

   ```powershell
   npm run dev
   ```

The API health endpoint is `http://localhost:4000/health`. To use the local
PostgreSQL container instead, start it with `npm run db:up`, configure local
`DATABASE_URL` and `DIRECT_URL` values, then run `npm run db:migrate` and
`npm run admin:create`.

When deploying the admin app, set `NEXT_PUBLIC_WEB_URL` to the public customer
website URL so the draw-proof link opens the deployed site instead of localhost.

For later schema development, use `npm run db:migrate:dev`; the normal setup
uses `prisma migrate deploy` to apply checked-in migrations without creating a
shadow database on Supabase.
