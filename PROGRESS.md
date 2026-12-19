# Progress

Last updated: 2026-12-20 02:40

## Now
First working version of Axon is built and verified locally (API smoke-tested end to end, UI checked in a browser). Nothing committed yet: waiting on the user to approve the initial commit.

## Next
1. Make the initial commit (`git add -A && git commit -m "feat: initial Axon app ..."`) once the user approves, and add a remote.
2. Add route-level code splitting in `client/src/App.tsx` (admin pages are the biggest chunk; JS is 89.6 KB gzipped today, under the 150 KB budget).
3. Add polling or "new posts" refresh on boards and mail (currently refreshes on navigation only).
4. Decide data-retention rules for posts, messages, rejected accounts and the audit log (needs a policy decision; children's data).
5. Production hardening: HTTPS, `TRUST_PROXY`, secrets in a manager, backups / point-in-time recovery for Postgres.

## Done recently
- 2026-12-20: Second restyle at the user's request to look "less AI-generated": kept navy + italic serif from the mockup, replaced glows/glass/gradient pills/light arcs with flat navy, paper grain, cream + marigold, printed rules and a hand-drawn marker underline. Plain CSS in `client/src/styles/`.
- 2026-12-20: Restyled the whole client to the user's "midnight blue" mockup (navy gradient, light arcs, italic serif UI, glass panels, icon nav); still plain CSS in `client/src/styles/` plus inline SVG icons in `client/src/components/Icon.tsx`. Verified in the browser on sign-in, Commons and Central admin.
- 2026-12-20: Built server (Express 5, Prisma 6, Postgres 16) and client (React 19, Vite, React Router 7). 21 tests pass for login rules and authorization policies; lint, typecheck and prettier clean.

## Open questions / blockers
- Data retention periods (see Next 4).
- Should school admins be able to read reported private messages in full context, or only the reported message (current behaviour: only the reported message)?

## Context to remember
- Visual direction (user, 2026-12-20): "yearbook" look (navy, cream, marigold, italic serif, no glow/glass); originally from the midnight-blue mockup (`~/Downloads/Axon Central Administration Dashboard.png`). Deviations kept on purpose: headings are white (mockup's black-on-navy failed contrast), letter/post text is upright for readability, no settings gear yet.
- Decisions (user, 2026-12-20): TypeScript stack; students self-register with the school passkey and need school-admin approval; cross-school mail posts immediately with report + moderate; "individual private boards" means both 1-to-1/group mail and personal follower-only boards.
- No user search on purpose (child safety): mail is addressed by exact username.
- Central admin has no school; its passkey is `CENTRAL_PASSKEY` in `server/.env`.
- Postgres runs in Docker on port 5440 (`npm run db:up`); client dev server on 5180 because 5173 is used by another project.
- Docker Desktop's proxy setting points at an office proxy that is unreachable off-network, so `docker pull` fails; the local `postgres:16` image is used.
- `AuditLog` is append-only via a trigger in the init migration; never add update/delete paths.
