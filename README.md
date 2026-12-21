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

GitHub Actions runs `npm run verify:quick`, `npm run typecheck` and `npm run verify:full` on pushes to `main` and `codex/**`. A successful run on `main` packages the site, the runtime configuration generator and the npm manifests. Publishing is separate from the GitHub workflow.

1. Verify the commit and the archive with `sha256sum -c guildforce.sha256`. Extract it into an empty staging directory outside the web root.
2. From that directory, run `node scripts/generate-runtime-env.mjs` with the host's runtime configuration. Check the Supabase and PostHog settings without printing them. Keep the environment file outside `dist/`.
3. Keep the previous release and its hashed assets for open tabs. Switch the staged `dist/` into the active Nginx document root atomically. Keep the checked-out sources and npm manifests in sync with the deployed commit.
4. Verify the homepage, runtime configuration, static assets and demo over HTTPS. On failure, switch back to the previous release and repeat the checks. No Nginx reload is needed for a static file change.

## Security Notes

- Never commit secrets (`.env`, service-role keys, tokens).
- Keep `.env.example` sanitized (placeholders only).
- Respect Supabase RLS-first design for all app features.

## License

◆ This project is **source-available and proprietary** ("All Rights Reserved").  
Public repository access does not grant rights to reuse or redistribute the code.  
See `LICENSE` for full terms.
