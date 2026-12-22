# Guildforce

◆ **Guildforce** is a guild operations platform for World of Warcraft communities.  
It helps guild leaders and officers manage rosters, wishes, polls, and forum discussions in one place.

**Live app:** `https://guildforce.app`

## Product Highlights

- Battle.net-based authentication with Supabase session handling.
- Guild-centric operations: members, ranks, roster access rules, and activity flows.
- Wish workflow with status lifecycle (pending, approved, rejected).
- Advanced polls with sections, question logic, respondent targeting, and result visibility rules.
- Full forum system with moderation, sanctions, and realtime notifications.
- Bilingual user experience (French / English).

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| UI | Tailwind CSS, shadcn/ui |
| Backend | Supabase (PostgreSQL, RLS, Edge Functions) |
| Data Fetching | TanStack Query |
| Testing | Vitest, Testing Library |

## Quick Start

### 1) Install dependencies

```bash
npm install
```

### 2) Configure environment

Create `.env` at the repository root (or copy from `.env.example`):

```bash
VITE_SUPABASE_PROJECT_ID="your-project-id"
VITE_SUPABASE_PUBLISHABLE_KEY="your-anon-key"
VITE_SUPABASE_URL="https://your-project-id.supabase.co"
VITE_POSTHOG_PROJECT_TOKEN="your-posthog-project-token"
VITE_POSTHOG_HOST="https://eu.i.posthog.com"
VITE_POSTHOG_ENABLED="true"
```

### 3) Run locally

```bash
npm run dev
```

## Scripts

- `npm run dev` - start Vite dev server.
- `npm run build` - build production bundle.
- `npm run build:dev` - build in development mode.
- `npm run preview` - preview the production build locally.
- `npm run lint` - run ESLint.
- `npm run test` - run Vitest suite.
- `npm run e2e:install` - install Playwright Chromium.
- `npm run e2e:auth:record member` - record one OAuth session state.
- `npm run e2e:snapshots` - capture authenticated screenshots by role.
- `npm run e2e:snapshots:rolepack` - run predefined role screenshot packs.

Role snapshots runbook: `docs/e2e-role-snapshots.md`
Permissions matrix: `docs/permissions-matrix.md`

## Supabase

- Migrations: `supabase/migrations`
- Edge Functions: `supabase/functions`
- Migration procedure (manual): `MIGRATION_SUPABASE.md`

## Testing & Quality

◆ Main test folder: `src/__tests__`  
◆ Run checks before PR/merge:

```bash
npm run lint
npm run test
```

## Deployment

GitHub Actions verifies pushes to `main` and `codex/**`. Run `npm run ci:runtime` to build the app and audit the six public routes in Chromium. A local preview serves sample legal pages and release notes. Both axe and contrast checks require the expected URL, a rendered heading and complete route coverage. Private sessions are separate from CI.

The VPS checks for a successful push to the current `main` approximately every three minutes. A dispatch, PR, branch or failed run cannot publish. The artifact name binds the commit to the SHA-256 fingerprint of the static files. The VPS rebuilds the exact commit in isolation with Node 22.24.0, using the lockfile and an offline build step. Publication stops if the files differ. The timer only deploys the static site and its source mirror. It never runs SQL or publishes Supabase functions.

The server retains its public runtime configuration, the previous release and the previous release's assets. An atomic directory exchange switches the site. HTTPS probes compare the homepage, login, demo, configuration and entry bundles at activation, 10 seconds and 30 seconds. A failed check restores the previous version and blocks the failed commit. Interrupted exchanges are recovered on the next timer run. A new successful commit is required to resume publication after rollback.

Operators can inspect `systemctl status guildforce-delivery.timer` and `journalctl -u guildforce-delivery.service`. Use the installed controller with `check` for live verification or `rollback` to restore the previous release. Stop the timer before maintenance. The root-owned controller, worker and service files are installed separately by the operator. Repository changes cannot replace the installed automation through a deployment. Never install the controller from the live web directory.

See [delivery operations](scripts/delivery/README.md) for recovery and upgrade procedures.

## Security Notes

- Never commit secrets (`.env`, service-role keys, tokens).
- Keep `.env.example` sanitized (placeholders only).
- Respect Supabase RLS-first design for all app features.

## License

◆ This project is **source-available and proprietary** ("All Rights Reserved").  
Public repository access does not grant rights to reuse or redistribute the code.  
See `LICENSE` for full terms.
