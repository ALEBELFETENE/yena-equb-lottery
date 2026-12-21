# Supabase setup

## Local Supabase

The repository includes Supabase CLI configuration. With Docker Desktop
running, start the local services from the repository root:

```powershell
npx supabase start
Copy-Item .env.local.example .env.local
```

Set `DATABASE_URL` and `DIRECT_URL` in the root `.env.local` to the local
database URL printed by the CLI (the default local database port is `54322`).
Then apply migrations, create an admin account, and start both local apps:

```powershell
npm run db:migrate
npm run admin:create
npm run dev
```

The admin setup command prompts for the phone and password in the terminal.
The local Supabase Studio is available at `http://127.0.0.1:54323`. Stop local
Supabase with `npx supabase stop`.

## Hosted Supabase

The Express API connects to PostgreSQL through Prisma. The browser does not
connect directly to the database, so do not expose database URLs or Supabase
secret keys in `NEXT_PUBLIC_*` variables.

1. Create a Supabase project and open **Project Settings → Database →
   Connection string**.
2. Use the Transaction pooler URL on port `6543` for `DATABASE_URL`, adding
   `pgbouncer=true`. Use the direct connection or Session pooler on port `5432`
   for `DIRECT_URL`.
3. Create the public `prize-images` bucket and private `payment-proofs` bucket.
4. Copy `.env.local.example` to `.env.local` for local use and add the project
   database strings, `SUPABASE_URL`, and `SUPABASE_SECRET_KEY`.
5. Apply checked-in Prisma migrations and create the first admin:

   ```powershell
   npm run db:migrate
   npm run admin:create
   ```

If the database already has tables, check its current schema and Prisma
migration history before running migrations. Do not apply the SQL schema and
Prisma migrations as separate competing initialization methods. If Prisma
reports that a relation already exists, stop and reconcile migration history.

Payment recipient variables are `TELEBIRR_RECEIVER_NAME`,
`TELEBIRR_RECEIVER_PHONE`, `CBE_ACCOUNT_NAME`, `CBE_ACCOUNT_NUMBER`,
`ABYSSINIA_ACCOUNT_NAME`, and `ABYSSINIA_ACCOUNT_NUMBER`. Keep their values out
of source control.

Uploads use Supabase Storage in production. Existing local files under
`api/uploads` must be copied into the corresponding buckets before deployment;
Vercel's filesystem is temporary. Production OTP delivery requires
`AFRO_SMS_API_KEY`, `AFRO_SMS_FROM`, and `AFRO_SMS_SENDER`.

See [VERCEL_DEPLOYMENT.md](VERCEL_DEPLOYMENT.md) for deploying the customer
site, admin portal, and API as one Vercel project.
