# Deploy Alex Raffle with Supabase and Render

This repository deploys as three Render web services (API, customer site, and
admin site) backed by a Supabase PostgreSQL database. The API's uploaded payment
proofs and prize photos are stored on a Render persistent disk.

## 1. Prepare the repository

1. Commit and push this project to a private GitHub repository. Do not commit
   `apps/api/.env`, database URLs, payment account details, or passwords.
2. Sign in to Supabase and create a project. Save the database password in a
   password manager.
3. In Supabase, open **Project Settings → Database → Connection string**. Copy
   the **Session pooler** URL for `DATABASE_URL` (port `5432`, user usually
   `postgres.<project-ref>`). Use the **Direct connection** URL for
   `DIRECT_URL` if it is reachable from Render; otherwise use the session
   pooler URL for both. URL-encode special characters in the password.

The session pooler is used here for a persistent Node server and Prisma
migrations. Avoid the transaction pooler for migrations.

## 2. Create the Render services

1. In Render, choose **New → Blueprint** and connect the GitHub repository.
2. Render reads `render.yaml` and proposes the API, customer, and admin
   services. Review the plan and monthly cost before creating them. The API
   needs a paid instance because it uses a persistent disk; the Blueprint
   provisions a 1 GB disk for uploaded payment proofs and prize images.
3. Before the first deploy completes, open the API service's **Environment**
   page and set:
   - `DATABASE_URL` and `DIRECT_URL` to the Supabase URLs above.
   - `TELEBIRR_RECEIVER_NAME` and `TELEBIRR_RECEIVER_PHONE` if you accept
     Telebirr payments.
   - `CBE_ACCOUNT_NAME` and `CBE_ACCOUNT_NUMBER` if you accept CBE transfers.
   - `ABYSSINIA_ACCOUNT_NAME` and `ABYSSINIA_ACCOUNT_NUMBER` if you accept
     Abyssinia transfers.

   Set account details only for payment methods you plan to offer. Render
   generates `JWT_SECRET` automatically. Never expose it in either frontend.
4. Trigger deploy for the API, then the customer and admin services. Each
   frontend receives the API URL from the Blueprint. The admin receives the
   customer URL for the draw verification link.

## 3. Check the deployment

Open the API service's public URL plus `/health`; it should return
`{"ok":true}`. Open the customer and admin service URLs and confirm the pages
load. Check the Render logs if a deploy fails; the API deploy runs committed
Prisma migrations before starting.

## 4. Create the first administrator

After migrations finish, create the admin once from an interactive terminal.
In PowerShell, set the production `DATABASE_URL` and `DIRECT_URL` temporarily
in the current terminal session, then run:

```powershell
$env:DATABASE_URL = Read-Host "Paste Supabase session pooler URL"
$env:DIRECT_URL = Read-Host "Paste Supabase direct or session URL"
npm run admin:create
Remove-Item Env:DATABASE_URL
Remove-Item Env:DIRECT_URL
```

The command prompts for the admin phone and a hidden password. Run it from the
repository root after installing dependencies (`npm ci`). It creates only the
first admin. Sign in at the Render admin URL, then clear the clipboard if you
copied a database URL. Do not paste credentials into chat or commit them.

If your current network cannot reach Supabase, run this one-time command from
another trusted computer/network that can reach the database. Do not enable a
public database firewall rule just for convenience.

## 5. Custom domains and future changes

You can attach a custom domain to each Render service from its **Settings →
Custom Domains** page and follow the DNS records Render provides. Keep the
customer and admin site URLs separate. When domains change, update any
service-to-service URL environment values and redeploy.

For each later release, push the change to GitHub. Render builds and deploys
the three services; the API applies pending Prisma migrations before startup.
Back up the Supabase database and periodically export the API uploads disk.

## Deployment notes

- The app does not use Supabase Auth or Supabase Storage; PostgreSQL is accessed
  by Prisma through the API, and uploads live on the API's persistent disk.
- The API health endpoint checks that the process is running; it does not run a
  database query.
- `render.yaml` provisions paid Render services and a persistent disk. Confirm
  current pricing in your Render account before creating the Blueprint.
