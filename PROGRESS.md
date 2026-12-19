# Progress

Last updated: 2026-12-20 03:00

## Now
Render deployment prepared on branch `feature/render-deploy` (3 commits, verified locally in production mode). Not pushed yet: waiting on the user.

## Next
1. Push `feature/render-deploy` and open a pull request into `main` for Elijah to review.
2. After merge: Render > New > Blueprint on `prince-eL/Axon`, enter the three secrets, then run `npm run db:seed -w server` in the Render shell (steps in `docs/SETUP.md` section 10).
3. Route-level code splitting in `client/src/App.tsx`.
4. Polling / refresh for new posts and mail.
5. Data-retention rules and move to paid Render plans with backups before real students use it.

## Done recently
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
- Deploy: Render, one web service serving API + client; free plan has no pre-deploy step, so migrations run in startCommand.
- Decisions (user, 2026-12-20): TypeScript stack; students self-register with the school passkey and need school-admin approval; cross-school mail posts immediately with report + moderate; "individual private boards" means both 1-to-1/group mail and personal follower-only boards.
- No user search on purpose (child safety): mail is addressed by exact username.
- Central admin has no school; its passkey is `CENTRAL_PASSKEY` in `server/.env`.
- Postgres runs in Docker on port 5440 (`npm run db:up`); client dev server on 5180 because 5173 is used by another project.
- Docker Desktop's proxy setting points at an office proxy that is unreachable off-network, so `docker pull` fails; the local `postgres:16` image is used.
- `AuditLog` is append-only via a trigger in the init migration; never add update/delete paths.
