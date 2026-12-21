# Deploy the full raffle system as one Vercel project

The repository root is a Next.js app. Customer pages keep their existing URLs,
admin pages are under `/admin`, and the Express API is served by one Vercel
Function at `/api/*`. PostgreSQL and uploaded images remain in Supabase.

## 1. Configure Supabase

Create a public `prize-images` Storage bucket and a private `payment-proofs`
bucket. Keep the Supabase secret key on the server; never use a `NEXT_PUBLIC_`
name for it.

Use the Supabase transaction pooler URL on port `6543` for `DATABASE_URL` and
the direct or session-pooler URL on port `5432` for `DIRECT_URL`. URL-encode any
special characters in the database password.

If the database already has tables, check its existing schema and Prisma
migration history before applying migrations. Do not paste the SQL schema and
run Prisma migrations on the same database as competing setup methods.

## 2. Add Vercel environment variables

In the Vercel project's **Settings → Environment Variables**, add these for
Production and Preview:

```text
NODE_ENV=production
DATABASE_URL=<Supabase transaction pooler URL on port 6543>
DIRECT_URL=<Supabase direct or session pooler URL on port 5432>
JWT_SECRET=<new random secret with at least 32 characters>
JWT_EXPIRES_IN=7d
TELEBIRR_VERIFY_URL=https://transactioninfo.ethiotelecom.et/receipt
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SECRET_KEY=<Supabase server-side secret key>
SUPABASE_PRIZE_BUCKET=prize-images
SUPABASE_PAYMENT_BUCKET=payment-proofs
```

Add the payment recipient settings you use: `TELEBIRR_RECEIVER_NAME`,
`TELEBIRR_RECEIVER_PHONE`, `CBE_ACCOUNT_NAME`, `CBE_ACCOUNT_NUMBER`,
`ABYSSINIA_ACCOUNT_NAME`, and `ABYSSINIA_ACCOUNT_NUMBER`. Production OTP delivery
also needs `AFRO_SMS_API_KEY`, `AFRO_SMS_FROM`, and `AFRO_SMS_SENDER`.

Do not add `API_URL` or `NEXT_PUBLIC_WEB_URL`; frontend requests use same-origin
`/api` paths. `PORT` and `UPLOAD_DIR` are for local development only.

## 3. Import and deploy

Import the Git repository as one Vercel project. Keep **Root Directory** set to
`./`, select **Next.js**, and leave the standard build settings in place. The
root `vercel.json` routes API requests to the Express function. Deploy once.

## 4. Prepare the database and admin account

From a trusted computer, use the production database URLs only in the current
PowerShell session, then run the migrations and create the admin account:

```powershell
$env:DATABASE_URL = Read-Host "Supabase transaction pooler URL"
$env:DIRECT_URL = Read-Host "Supabase direct or session pooler URL"
npm ci
npm run db:migrate
npm run admin:create
Remove-Item Env:DATABASE_URL
Remove-Item Env:DIRECT_URL
```

The admin command prompts for the account credentials. Do not commit them or
put them in Vercel variables. If migration fails because a table already exists,
stop and reconcile the current database with Prisma migration history first.

## 5. Verify

- Open `/` and `/admin/login` on the deployed domain.
- Check `/api/health` returns `{"ok":true}`.
- Sign in at `/admin/login`; check `/admin/raffles` and `/admin/orders`.
- Upload a prize image and payment proof, and confirm they use the configured
  Supabase Storage buckets.
- If a request fails, inspect **Deployments → Functions → Logs**.

## Local commands

Copy `.env.local.example` to `.env.local`, fill in local Supabase/database
values, then run:

```powershell
npm ci
npm run dev
```

This starts Next.js on port 3000 and the local Express API on port 4000. To
use an alternate web port when 3000 is already occupied, start `npm run
dev:api` in one terminal, then run `npm run dev:web -- -p 3010` in a second
terminal and open `http://localhost:3010`.

To exercise Vercel's local routing and serverless function handling instead, use
the Vercel CLI:

```powershell
npm install --global vercel
vercel dev
```

Then open the local URL printed by the CLI and check `/`, `/admin/login`, and
`/api/health`.

## Serverless notes

- File uploads use Supabase Storage when deployed. Vercel's local filesystem is
  temporary; files written there are not persistent. Move any old files that
  were stored under `backend/uploads` into the matching Supabase buckets.
- OTP values and login state are stored in PostgreSQL/JWTs, not process memory.
- The API handles each request in a Vercel Function. Do not add always-running
  workers or rely on long tasks finishing after a request; use a managed queue
  or scheduled Vercel Function for future background jobs.
- There are no application WebSocket routes in the current API. For future
  real-time state, use a managed realtime service or an external pub/sub store.
