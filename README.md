# Axon

Axon connects schools, starting in Uganda, so students can write to students at other schools.

- **Commons**: a board shared by every school.
- **School board**: private to one school's members.
- **Personal boards**: each user posts updates that only followers they approve can read.
- **Mail**: private conversations with one or more students at any school, addressed by exact username.
- **Admin**: a central admin adds schools and their school admins; school admins approve student sign-ups, moderate reports, suspend accounts and rotate the school passkey.

Sign-in needs a **username, password and school passkey**. Students register themselves with their school's passkey and stay pending until their school admin approves them.

## Run locally

Requires Node 24 and Docker. The full guide for a new developer, including Git setup, the branch workflow and troubleshooting, is in [docs/SETUP.md](docs/SETUP.md).

```bash
npm install
cp server/.env.example server/.env      # then change the secrets
npm run db:up                           # Postgres 16 on localhost:5440
npm run db:migrate -w server
npm run db:seed -w server               # central admin + demo schools if SEED_DEMO_DATA=true
npm run dev:server                      # API on :4000
npm run dev:client                      # app on http://localhost:5180
```

Demo accounts (only when `SEED_DEMO_DATA=true`) use the password `demo-password-123`:
`hillside_admin`, `amara.k`, `joel.m` (passkey `hillside-2026`) and `lakeside_admin`, `grace.a` (passkey `lakeside-2026`).
The central admin uses `CENTRAL_ADMIN_*` and `CENTRAL_PASSKEY` from `server/.env`.

## Deploy

Axon deploys to [Render](https://render.com) as one web service (API and React app together) plus Postgres, defined in [`render.yaml`](render.yaml). See [docs/SETUP.md](docs/SETUP.md#10-deploying-to-render) for the steps.

## Checks

```bash
npm test          # login rules and authorization policies
npm run typecheck
npm run lint
npx prettier --check .
```

## Safeguarding and security

Most users are children, so these are deliberate:

- No user search or directory: you can only reach someone whose exact username you know.
- Every post and message can be reported. Reports go to the author's school admin (and the central admin), who can hide the content. Hidden content is withheld by the API, not just the UI.
- School admins can read their own students' personal boards.
- Passwords and passkeys are hashed with scrypt. Sessions are random tokens in an HttpOnly, SameSite cookie, stored hashed and re-checked on every request, so a suspension takes effect at once.
- Login, registration and user lookup are rate-limited. Login failures look the same whether the username, password or passkey was wrong.
- Security and moderation events go to an `AuditLog` table that a database trigger makes append-only.

# Axon

# Axon
