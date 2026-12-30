# Alex Equb Lottery

A lottery platform with a customer website, an admin portal, an Express API,
PostgreSQL persistence, and Supabase Storage. The customer site and admin portal
are served by one Next.js app; the API runs at `/api/*` on the same origin.

## Project structure

```text
src/app/                 Next.js customer and admin routes
  (customer)/            Customer pages at the root URLs
  admin/                 Admin portal at /admin
components/              Shared customer and admin components
lib/                     Frontend API clients and language providers
api/index.js             Vercel serverless Express entry point
api/_src/                Express API source (kept out of Vercel function routing)
api/_prisma/             Prisma schema and migrations
api/_tests/              API test files
public/                  Next.js static assets
supabase/                Local Supabase configuration
```

## Common commands

```powershell
npm ci
npm run dev
npm run build
npm run db:migrate
npm run admin:create
```

Copy `.env.local.example` to `.env.local` for local environment values. See
[VERCEL_DEPLOYMENT.md](VERCEL_DEPLOYMENT.md) for the single-project Vercel
setup and required environment variables, and [SUPABASE_SETUP.md](SUPABASE_SETUP.md)
for database and storage setup.
