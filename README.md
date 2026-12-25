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

Open http://localhost:3000. The website is at `/`, the app at `/app` (sign up first), and a trial that needs no account at `/try`.

To load the demo project, with `pnpm dev` still running, run this in a second terminal:

```bash
pnpm db:seed                    # demo@graphnest.test / demo-pass-123
```

## Settings

Everything is in `.env.local`; `.env.example` lists all of it.

- **Public address:** set `BETTER_AUTH_URL` to the address people open, such as `https://maps.example.com`. Sign-in fails if it differs.
- **Emails:** "Forgot your password?" sends a link through [Resend](https://resend.com) when `RESEND_API_KEY` and `EMAIL_FROM` are set.
  Without them, the link is written to the server's log.
- **Google sign-in:** create an OAuth client ID (type "Web application") in the Google Cloud console, add
  `<your address>/api/auth/callback/google` as a redirect URI, and set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The button appears
  only when both are set.
- **Images:** they are saved in the `uploads` folder. To run more than one server, or on a host that wipes its disk, make a private
  bucket on Neon, Cloudflare R2 or Amazon S3 and set the `S3_` values. Images already in the folder don't move by themselves.
- **Netlify and Neon:** `netlify.toml` has the build settings, and each production deploy updates the database's tables first. Use Neon's
  pooled address for `DATABASE_URL`, and set all the values above in Netlify, since it has no `.env.local`.
- **Behind a proxy or load balancer:** sign-in attempts are counted per visitor address. If your host lists several addresses in
  `x-forwarded-for`, set `CLIENT_IP_HEADER` to the header that holds only the visitor's, such as `x-real-ip`. Otherwise everyone shares
  one count.
- **Limits per account:** `ACCOUNT_LIMITS=off`, already in `.env.example`, lets every account store as much as it likes. If strangers can sign
  up on your copy, remove it: each account then gets the Free plan's limits, which are numbers in `src/server/limits.ts`.
- **Error alerts:** with `RESEND_API_KEY` and `ADMIN_EMAIL` set, you get an email when something breaks on the server, at most once an hour
  for each kind of error. Without `EMAIL_FROM`, `ADMIN_EMAIL` must be the address of your Resend account.
- **Admin page:** set `ADMIN_EMAIL` to your address and open `/app/admin` to see accounts, usage and how full the hosting is. The address
  must be confirmed, by signing in with Google or through the emailed link. Everyone else gets "page not found".
- **Pricing, privacy and terms:** the pages in `src/app/(site)` describe the copy Navfal runs. If you host your own for other people, rewrite them.

## Other commands

`pnpm test` · `pnpm typecheck` · `pnpm lint` · `pnpm build && pnpm start`

## Layout

- `src/core` graph model, ops, geometry: no React, no server
- `src/editor` the app UI (portable to a desktop shell: no Next or server imports)
- `src/data-source` where the editor saves: the server (`http.ts`) or this browser (`local.ts`, the trial)
- `src/app/(site)`, `src/components/site` the website
- `src/app/app`, `src/app/try` the app and the trial
- `src/server`, `src/app/api` database, auth, API routes
- `scripts/seed.ts` demo data

## Licence

Graphnest is open source under the [MIT licence](LICENSE).
