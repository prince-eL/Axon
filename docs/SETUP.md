# Axon developer setup

How to get Axon running on your own computer, keep it up to date, and work alongside the rest of the team.
Follow it top to bottom the first time; after that, only "Every time you pull" and "Daily workflow" apply.

## 1. Install the tools (once)

| Tool                       | Version             | Check with      |
| -------------------------- | ------------------- | --------------- |
| Git                        | any recent          | `git --version` |
| Node.js                    | 24 or newer         | `node -v`       |
| Docker (Desktop or Engine) | any recent, running | `docker ps`     |

Node 24 is easiest through [nvm](https://github.com/nvm-sh/nvm) (`nvm install 24`) on macOS/Linux,
or the installer from [nodejs.org](https://nodejs.org) on Windows.

## 2. Tell Git who you are (once per computer)

Commits are credited to whoever Git is configured as. Use the email on your GitHub account so commits link to your profile:

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

If you share a computer with someone else, run the same two commands **without** `--global` inside the project folder instead.

## 3. Get the code and install (once)

```bash
git clone https://github.com/prince-eL/Axon.git
cd Axon
npm install
```

## 4. Create your local settings file (once)

```bash
cp server/.env.example server/.env
```

Open `server/.env` and change `CENTRAL_ADMIN_PASSWORD` and `CENTRAL_PASSKEY` to values of your own.
This file stays on your computer only: it is in `.gitignore`, and it should never be committed or sent over chat.
Everyone on the team has their own.

## 5. Start the database and fill it (once, and again whenever you reset it)

```bash
npm run db:up                 # Postgres 16 in Docker, on localhost:5440
npm run db:migrate -w server  # creates the tables
npm run db:seed -w server     # central admin, plus demo schools while SEED_DEMO_DATA=true
```

## 6. Run the app (every time you work)

Open two terminals in the project folder:

```bash
npm run dev:server   # API on http://localhost:4000 (restarts when you save)
npm run dev:client   # app on http://localhost:5180 (reloads when you save)
```

Open http://localhost:5180 and sign in.

| Account                 | Username                          | Password                          | School passkey             |
| ----------------------- | --------------------------------- | --------------------------------- | -------------------------- |
| Central admin           | value of `CENTRAL_ADMIN_USERNAME` | value of `CENTRAL_ADMIN_PASSWORD` | value of `CENTRAL_PASSKEY` |
| School admin (Hillside) | `hillside_admin`                  | `demo-password-123`               | `hillside-2026`            |
| Student (Hillside)      | `amara.k`                         | `demo-password-123`               | `hillside-2026`            |
| School admin (Lakeside) | `lakeside_admin`                  | `demo-password-123`               | `lakeside-2026`            |
| Student (Lakeside)      | `grace.a`                         | `demo-password-123`               | `lakeside-2026`            |

Demo accounts exist only locally. They are never created on Render (`SEED_DEMO_DATA=false` there).

## 7. Every time you pull new changes

Someone may have added packages or changed the database, so after `git pull` run:

```bash
npm install                   # picks up new or updated packages
npm run db:migrate -w server  # applies any new database changes
```

## 8. Daily workflow

Never commit straight to `main`. Work on a branch and merge through a pull request, so neither of us overwrites the other's work:

```bash
git switch main && git pull                 # start from the latest main
git switch -c feature/short-description     # e.g. feature/mail-refresh, fix/login-error
# ...make changes...
npm test && npm run typecheck && npm run lint && npx prettier --check .
git add -A && git commit -m "feat(mail): refresh the inbox every minute"
git push -u origin feature/short-description
```

Then open a pull request on GitHub and ask the other person to review it before merging.

Commit messages are one line in the form `type(area): what changed`, where type is `feat`, `fix`, `docs`, `refactor`, `test` or `chore`.

## 9. Changing the database

1. Edit `server/prisma/schema.prisma`.
2. Run `npm run db:migrate -w server -- --name describe_the_change`. This creates a migration file under `server/prisma/migrations/` and applies it.
3. Commit the migration file together with the schema change.

Never edit a migration that is already on `main`, and never add code that updates or deletes `AuditLog` rows (the database refuses it on purpose).

## 10. Deploying to Render

The app deploys as one Render web service (API and React app together) plus a Render Postgres database, described in `render.yaml`.

**First time (whoever owns the Render account):**

1. Sign in at [render.com](https://render.com) with GitHub and give it access to the `Axon` repository.
2. **New > Blueprint**, pick the repository and the `main` branch. Render reads `render.yaml`.
3. When asked, enter `CENTRAL_ADMIN_USERNAME`, `CENTRAL_ADMIN_PASSWORD` and `CENTRAL_PASSKEY`. Use strong values, different from your local ones.
4. Wait for the first deploy to finish (the build takes a few minutes).
5. Visit the `onrender.com` URL and sign in with the three values from step 3. The central admin account is created automatically when the service starts, so no shell is needed.

**After that:** every merge to `main` deploys automatically. Database migrations and the seed run each time the service starts.

**Forgot the central admin password?** In Render, open the `axon` service > **Environment**, change `CENTRAL_ADMIN_PASSWORD`, and save (Render redeploys). On start-up the app updates the password, signs the admin out of every device, and records the change in the audit log. Changing `CENTRAL_ADMIN_USERNAME` instead creates a second central admin rather than renaming the first.

**Good to know on the free plan:** the service sleeps after about 15 minutes without visitors, so the first visit afterwards takes up to a minute, and a free database expires after about 30 days. Check Render's pricing page and move to paid plans (with backups) before real students use Axon.

## Troubleshooting

| Problem                                              | Fix                                                                                                                                                                                             |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docker: failed to resolve reference` or pull errors | Docker can't reach the internet. Check Docker Desktop > Settings > Resources > Proxies is off unless you need a proxy.                                                                          |
| `port is already allocated` / `EADDRINUSE`           | Another program uses the port. Change it in `docker-compose.yml` (5440), `server/.env` `PORT` (4000) or `client/vite.config.ts` (5180), and update `DATABASE_URL` / `ALLOWED_ORIGINS` to match. |
| `P1000: Authentication failed`                       | `DATABASE_URL` in `server/.env` points at a different Postgres. It should be `localhost:5440`.                                                                                                  |
| `Missing required environment variable ...`          | `server/.env` is missing or incomplete. Compare it with `server/.env.example`.                                                                                                                  |
| Sign-in says "Request origin is not allowed"         | `ALLOWED_ORIGINS` in `server/.env` must match the address in your browser, e.g. `http://localhost:5180`.                                                                                        |
| Too many sign-in attempts                            | Sign-in is limited to 10 tries per 15 minutes. Wait, or restart `dev:server` to reset it locally.                                                                                               |
| Start again with an empty database                   | `docker compose down -v` (deletes local data only), then repeat step 5.                                                                                                                         |
