# Graphnest

Graph visualisation app: Next.js 16, TypeScript, CSS Modules, Postgres 16 (Drizzle), Better Auth.
See `HANDOFF.md` for the design and decisions.

## Run it locally

You need Node 22 or newer and a Postgres 16 database. Docker is only used to run that database. If you already have one,
skip the `docker compose` line and put its address in `DATABASE_URL` in `.env.local`.

```bash
git clone https://github.com/navfal-dev/graphnest.git
cd graphnest
corepack enable                 # once per machine: gives you the pinned pnpm
pnpm install
docker compose up -d            # Postgres on localhost:5432, user/password graphnest
cp .env.example .env.local      # Windows: copy .env.example .env.local
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Paste that last output after `BETTER_AUTH_SECRET=` in `.env.local`, then:

```bash
pnpm db:migrate                 # creates the tables
pnpm dev                        # http://localhost:3000
```

Sign up at http://localhost:3000, or load the demo project. With `pnpm dev` still running, in a second terminal:

```bash
pnpm db:seed                    # demo@graphnest.test / demo-pass-123
```

## Other commands

`pnpm test` · `pnpm typecheck` · `pnpm lint` · `pnpm build && pnpm start`

## Layout

- `src/core` graph model, ops, geometry: no React, no server
- `src/editor` the app UI (portable to a desktop shell: no Next or server imports)
- `src/data-source` how the editor talks to a backend
- `src/server`, `src/app/api` database, auth, API routes
- `scripts/seed.ts` demo data
