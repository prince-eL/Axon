# Progress

Last updated: 2026-12-20 12:00

## Now

Deployed on Render (free plan, no Shell). Branch `fix/free-plan-admin-setup` makes the app create/sync the central admin on start; pull request open, waiting on review and merge.

## Next

1. Merge the `fix/free-plan-admin-setup` pull request; Render redeploys and creates the central admin from its Environment values.
2. Sign in on the onrender.com URL with CENTRAL_ADMIN_USERNAME / CENTRAL_ADMIN_PASSWORD / CENTRAL_PASSKEY from Render's Environment tab.
3. Confirm the exposed database credential and admin password were rotated (they were pasted in chat on 2026-12-20).
4. Route-level code splitting in `client/src/App.tsx`.
5. Data-retention rules and paid Render plans with backups before real students use it.

## Done recently

- 2026-12-20: `fix/free-plan-admin-setup`: seed runs in Render's startCommand and syncs the central admin password from env (audited, sessions revoked); rate-limit replies are JSON with a wait message; SETUP.md updated.
- 2026-12-20: PR #1 (`feature/render-deploy`) merged; app deployed on Render via Blueprint.
- 2026-12-20: `feature/render-deploy`: Express serves the built client in production (SPA fallback, long-cache assets), `render.yaml` blueprint (web + Postgres, Frankfurt), migrations on start, scrypt lowered to OWASP low-memory profile (32 MiB), `docs/SETUP.md` guide for Elijah. Commits 0bab79d, ff487f8, daeb775.
- 2026-12-20: Pushed `main` (fd1dc7c) to github.com/prince-eL/Axon after Elijah added AmosQuety as collaborator.

- 2026-12-20: Second restyle at the user's request to look "less AI-generated": kept navy + italic serif from the mockup, replaced glows/glass/gradient pills/light arcs with flat navy, paper grain, cream + marigold, printed rules and a hand-drawn marker underline. Plain CSS in `client/src/styles/`.
- 2026-12-20: Restyled the whole client to the user's "midnight blue" mockup (navy gradient, light arcs, italic serif UI, glass panels, icon nav); still plain CSS in `client/src/styles/` plus inline SVG icons in `client/src/components/Icon.tsx`. Verified in the browser on sign-in, Commons and Central admin.
- 2026-12-20: Built server (Express 5, Prisma 6, Postgres 16) and client (React 19, Vite, React Router 7). 21 tests pass for login rules and authorization policies; lint, typecheck and prettier clean.

## Open questions / blockers

- Data retention periods (see Next 4).
- Should school admins be able to read reported private messages in full context, or only the reported message (current behaviour: only the reported message)?

## Context to remember

- Visual direction (user, 2026-12-20): "yearbook" look (navy, cream, marigold, italic serif, no glow/glass); originally from the midnight-blue mockup (`~/Downloads/Axon Central Administration Dashboard.png`). Deviations kept on purpose: headings are white (mockup's black-on-navy failed contrast), letter/post text is upright for readability, no settings gear yet.
- Repo: github.com/prince-eL/Axon (owner Elijah = prince-eL; user pushes as AmosQuety). Git on this machine is configured as Elijah, so commits here use an explicit author override.
- Deploy: Render, one web service serving API + client; free plan has no pre-deploy step or Shell, so migrations and seed run in startCommand. External DB connections from the user's IP are silently dropped by Render (IP access control), so do admin bootstrap inside Render, not from a laptop.
- Decisions (user, 2026-12-20): TypeScript stack; students self-register with the school passkey and need school-admin approval; cross-school mail posts immediately with report + moderate; "individual private boards" means both 1-to-1/group mail and personal follower-only boards.
- No user search on purpose (child safety): mail is addressed by exact username.
- Central admin has no school; its passkey is `CENTRAL_PASSKEY` in `server/.env`.
- Postgres runs in Docker on port 5440 (`npm run db:up`); client dev server on 5180 because 5173 is used by another project.
- Docker Desktop's proxy setting points at an office proxy that is unreachable off-network, so `docker pull` fails; the local `postgres:16` image is used.
- `AuditLog` is append-only via a trigger in the init migration; never add update/delete paths.
