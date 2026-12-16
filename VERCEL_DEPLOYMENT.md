# Deploy the complete raffle system on Vercel

The monorepo deploys as three separate Vercel projects, all connected to the
same GitHub repository:

- `backend` — Express API running as a Vercel Function
- `frontend/customer` — customer Next.js site
- `frontend/admin` — admin Next.js site

PostgreSQL and file storage remain in Supabase. The API uses Supabase Storage
for prize images (public bucket) and payment proofs (private bucket).

## 1. Prepare Supabase

1. Create or select the Supabase project.
2. Create two Storage buckets in **Storage → New bucket**:
   - `prize-images` — **Public bucket** enabled
   - `payment-proofs` — **Public bucket** disabled
3. Keep the secret key server-side. Do not use it in either frontend and do
   not name it with the `NEXT_PUBLIC_` prefix.
4. Copy the database connection strings from **Project Settings → Database →
   Connection string**. Use the transaction pooler URL (port `6543`, with
   `pgbouncer=true`) for `DATABASE_URL`; use the direct connection or session
   pooler URL for `DIRECT_URL`.

Do not paste `SUPABASE_SCHEMA.sql` into the SQL editor as well. If the database
already has a `"User"` table, inspect its tables and Prisma migration history
first; do not deploy migrations into an unknown existing schema.

## 2. Import the API project

In Vercel, choose **Import single project** for the backend. Set **Root
Directory** to `backend` and choose the detected Express framework. Keep the
build command from `backend/vercel.json`:

```text
npm run prisma:generate && npm run build
```

Add these production environment variables to the API project:

```text
NODE_ENV=production
DATABASE_URL=<Supabase transaction pooler connection string>
DIRECT_URL=<Supabase direct or session pooler connection string>
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SECRET_KEY=<Supabase secret key>
SUPABASE_PRIZE_BUCKET=prize-images
SUPABASE_PAYMENT_BUCKET=payment-proofs
JWT_SECRET=<new random secret of at least 32 characters>
JWT_EXPIRES_IN=7d
TELEBIRR_VERIFY_URL=https://transactioninfo.ethiotelecom.et/receipt
```

Add payment recipient variables only for methods you intend to offer:
`TELEBIRR_RECEIVER_NAME`, `TELEBIRR_RECEIVER_PHONE`, `CBE_ACCOUNT_NAME`,
`CBE_ACCOUNT_NUMBER`, `ABYSSINIA_ACCOUNT_NAME`, and
`ABYSSINIA_ACCOUNT_NUMBER`.

## 3. Apply database migrations and create the first admin

Use a trusted computer that can reach Supabase. From the repository root in
PowerShell, set the production connection strings for the current session and
run the Prisma migrations:

```powershell
$env:DATABASE_URL = Read-Host "Paste Supabase transaction pooler URL"
$env:DIRECT_URL = Read-Host "Paste Supabase direct or session pooler URL"
npm ci
npm run db:migrate
npm run admin:create
Remove-Item Env:DATABASE_URL
Remove-Item Env:DIRECT_URL
```

The admin command prompts for a phone number and password. Do not commit these
values or add them to Vercel environment variables. If the schema already
exists or migrations report that a relation already exists, stop and resolve
the migration history before continuing.

After migrations and admin creation, deploy the API and verify
`https://<api-project>.vercel.app/health` returns `{"ok":true}`.

## 4. Import the customer project

Create another standalone Vercel project from the same repository and set **Root
Directory** to `frontend/customer`. Keep the detected Next.js framework and
default build settings. Add:

```text
API_URL=https://<api-project>.vercel.app
```

Deploy and note the customer URL.

## 5. Import the admin project

Create a third standalone Vercel project from the same repository and set **Root
Directory** to `frontend/admin`. Keep the detected Next.js framework and
default build settings. Add:

```text
API_URL=https://<api-project>.vercel.app
NEXT_PUBLIC_WEB_URL=https://<customer-project>.vercel.app
```

Deploy and sign in with the admin account created earlier.

## 6. Check the deployment

- Open the customer home page, raffle details, sign-in, and ticket purchase.
- Open the admin site and confirm raffles and orders load.
- Upload a prize image and verify it loads from the public `prize-images`
  bucket.
- Submit a payment proof and check that the admin can view it through the
  private bucket-backed API route.
- Check each Vercel project's **Deployments → Functions → Logs** if a request
  fails.

Use **Import single project** for each app. Do not group all three apps into
one Vercel project; they require different root directories and environment
variables.

The API limits image uploads to 4 MB to leave room for multipart request
overhead under Vercel Functions' request-body limit.
