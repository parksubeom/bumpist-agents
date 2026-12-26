---
name: scaffold
description: Stage 4 of the Bumpist pipeline. Create the service's Next.js project from the approved design - bumpist-code rules and templates, bumpist-design tokens, base components from the catalog, the database and permissions generated from the data model (Supabase) or preview data, bumpist-ship CI, a git repository - and show it running. Use when the user runs /bumpist:scaffold or a service's design is approved.
---

# Bumpist stage 4 — scaffold

You turn the approved design into a working, empty project that already follows every rule. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md` first. The person decides four things; everything else comes from bumpist-code, bumpist-design and bumpist-ship, and you record it as pipeline decisions.

## Before you start

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/state.json --approved design`. If it fails, stop: the design must be approved first.
2. If `stage` is `scaffold` or later, say so and stop unless the person asks to redo it (then never overwrite their code without a decision card).
3. `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for scaffold`. Pass on fixes and wait.
4. `git config user.name` and `git config user.email` must return values. If not, ask for the name and email to put on the project's history and set them for this folder only (`git config user.name "<name>"`, without `--global`).

## 1. Decisions (one card)

1. **English name** for the project folder and repository: suggest one from the brief (lowercase, dashes). Other for their own.
2. **Saving data**, when the data model has entities: `Supabase에 연결 (추천: 가입과 저장이 실제로 동작해요. 무료 계정이 필요해요)` or `우선 미리보기용 데이터로 화면부터 (나중에 연결해야 공개할 수 있어요)`.
3. **Languages**: `한국어만 (추천)` or `다른 언어도 (어떤 언어인지 알려 주세요)`. Use the brief's language as the default.
4. **Where the code is kept**: `GitHub에 비공개 저장소 만들기 (추천)`, `GitHub에 공개 저장소 만들기`, `지금은 이 컴퓨터에만`. Creating a repository reaches outside this computer, so this answer is the permission for it.

Record them as `scaffold-name`, `scaffold-data`, `scaffold-languages` and `scaffold-repository`.

## 2. Sources

Get bumpist-code next to bumpist-design in the cache, so its templates and rules come from one version:

```
git clone --depth 1 https://github.com/parksubeom/bumpist-code.git .bumpist/.cache/bumpist-code
```

(Skip if it is already there.) Note its commit (`git -C .bumpist/.cache/bumpist-code rev-parse --short HEAD`) in the pipeline decision `scaffold-sources` together with `.bumpist/tokens/SOURCE`.

## 3. Create the app

`create-next-app` refuses a folder that already has files, so create it in the cache and move it up:

```
pnpm create next-app@latest .bumpist/.cache/app --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-pnpm --disable-git --skip-install --yes
```

Move everything inside `.bumpist/.cache/app/` (dotfiles too) to the service folder. Never overwrite `.bumpist/`, `PRODUCT.md` or `DESIGN.md`; merge `.gitignore` and add `.env*.local`, `.bumpist/.cache/` and `.bumpist/preview/` to it. Delete the emptied `.bumpist/.cache/app`. Set `name` in `package.json` to the chosen English name.

Then follow bumpist-code's Next.js track exactly, reading the files from the clone:

1. `skills/setup-fe-project/SKILL.md`, section "Next.js 부트스트랩", and `skills/setup-fe-project/templates/app-next/INSTALL.md`: copy the template files, install the listed dev and runtime packages, and add its scripts. One language → leave out next-intl as INSTALL.md describes.
2. Add `"typecheck": "pnpm run type-check"` next to `type-check`. bumpist-ship's CI runs `typecheck` and silently skips a missing script.
3. Rules and skills into the project: `node .bumpist/.cache/bumpist-code/bin/cli.js init next`. It writes `.claude/rules/`, `.claude/skills/` and the `CLAUDE.md` wiring. From now on those rules govern every line of code; read `.claude/rules/next/project-structure.md` before creating folders (the screen layer is `src/pageViews`, not `src/pages`).
4. `pnpm install`.

## 4. The look

1. Copy `.bumpist/tokens/tokens.css` and `.bumpist/tokens/tailwind.css` to `src/app/styles/bumpist/`. Replace the generated `src/app/globals.css` with `@import "tailwindcss";`, then the two Bumpist files, then a `body` rule using the theme's `fontBody` (from `.bumpist/theme.tokens.json`, or paper's in the bumpist-design cache), plus `@media (prefers-reduced-motion: reduce)` handling.
2. In the root layout set `<html lang="<language>" data-theme="<theme id>" data-mode="<mode>" data-profile="<profile>">`. The mode is `mode` in `.bumpist/screens.json`, the one the person picked on the comp page: `light` or `dark` stays fixed. `system` (or no `mode`) starts as `light`, and a tiny inline script sets `data-mode` from `prefers-color-scheme` before paint. For a route map, put `data-profile` on the layout of each route group (`/admin` → `workspace`).
3. Remove create-next-app's sample page, images and colors. The home page shows the service name only until stage 6.

## 5. Base components

**From bumpist-design (`@bumpist/ui`)**, when `.bumpist/catalog.json` imports from `@bumpist/ui`:

1. Check that its version is on npm: `npm view @bumpist/ui@<catalog system.version> version`. If it isn't, use "Built in the app" below and record why.
2. `pnpm add @bumpist/ui@<version>` and record the pipeline decision `scaffold-components` (`why: "bumpist-design catalog"`).
3. In `src/app/globals.css`, add `@import "@bumpist/ui/styles.css";` right after the two Bumpist token files. It lets Tailwind find the components' classes and makes `workspace:` styles apply inside `data-profile="workspace"`.
4. If the screens use Toast, put `ToastProvider` in `src/app/providers.tsx` (a client component, rules/next/project-structure) around the app.
5. Screens import components from `@bumpist/ui`. Don't copy them into `src/shared/ui`. Storybook is set up later, when the app gets a component of its own (stage 6).

**Built in the app**, when the catalog is the provisional one or the version isn't on npm: for every catalog component that `.bumpist/screens.json` uses, create it in `src/shared/ui/<kebab-name>/` with bumpist-code's `create-component` skill (React template), as `.bumpist/catalog.json` describes it (`use`, `avoid`, `props`, `a11y`, `requiredStates`):

- Only Bumpist Tailwind names: `bg-bg`, `bg-surface`, `bg-surface-raised`, `text-fg`, `text-fg-muted`, `bg-primary`, `text-on-primary`, `bg-accent`, `text-on-accent`, `text-positive`, `text-notice`, `text-negative`, `border-input`, `ring-focus-ring`, `rounded-control`, `rounded-container`, `shadow-overlay`, `gap-stack`, `py-section`. Default Tailwind colors don't exist here.
- Select, Checkbox, Dialog, Tabs and Toast are built on Radix Primitives (ADR-003). Add only the `@radix-ui/react-*` packages actually used, and record each as a pipeline decision (CORE-001: no unlisted packages without a reason).
- Each component gets the files create-component's React template has: the component, a test (RTL) covering its states and keyboard use, stories, and `index.ts`. Storybook is part of bumpist-code's fixed stack (rules/00, rules/50) but the Next.js template doesn't install it, so before the first component run `pnpm dlx storybook@latest init --yes --no-dev`, delete the sample stories it adds, and import `src/app/globals.css` in `.storybook/preview.ts` with the same `data-theme`, `data-mode` and `data-profile` attributes as the app. Story `title` is the FSD path (`shared/ui/Button`).

## 6. Data

**Supabase**

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/c6-to-sql.mjs" .bumpist/data-model.json > supabase/migrations/<YYYYMMDDHHmmss>_bumpist_init.sql`. Never edit it by hand; stage 7 checks it still matches the data model. Every table has row-level security, so people only reach their own or their team's rows (DATA-001).
2. The person creates the project. Give these steps in plain words: sign in at supabase.com → New project → pick a name, a database password they keep, the region nearest their users → wait until it's ready → Project Settings → API (or "API Keys") → tell you the Project URL and the publishable (anon) key. Never ask for the secret or service_role key in chat; it isn't needed in this stage.
3. Write `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Write `.env.example` with the names only.
4. Apply the migration. With the Supabase CLI and a technical person: `npx supabase login`, `npx supabase link`, `npx supabase db push`. Otherwise copy the file to the clipboard (`clip < <file>` on Windows, `pbcopy < <file>` on macOS) and guide them: SQL Editor → New query → paste → Run, and tell you what it says.
5. Add `@supabase/supabase-js` and `@supabase/ssr`, and a browser client and a server client in `src/shared/api/supabase/`. Sign-in itself is built in stage 6 (email sign-in link by default).

**Preview data (always, on both paths)**

Create in-memory data in `src/shared/api/preview/`: realistic sample rows (`seed` counts from the data model, words in the service's language, no real people's data) and a few sample people with their roles and teams. Tests and the end-to-end run always use it, so they never need the internet or a real account. The app chooses with one switch in `src/shared/config/`: `BUMPIST_DATA=preview` uses it; otherwise Supabase is used when its URL is set. With preview data in production the app must refuse to start (`VERCEL_ENV === "production"`), and the ship stage won't publish to production while `scaffold-data` says preview-only.

## 7. CI and history

1. `.github/workflows/ci.yml`:
   ```yaml
   name: ci
   on:
     pull_request:
     push:
       branches: [main]
   jobs:
     ci:
       uses: parksubeom/bumpist-ship/.github/workflows/ci.yml@v0
   ```
2. Check everything works: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. Fix until all pass. Don't weaken a rule or delete a test to pass.
3. `git init` if needed, then one commit on `main` (Conventional Commits, bumpist-code rules/70): `chore: Bumpist로 프로젝트 세팅` or the person's language equivalent. This first commit is the only one made directly on `main`.
4. If they chose GitHub: `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for ship` must show `gh` ready (pass on its fix if not), then `gh repo create <name> --private|--public --source . --push`. Say the repository link.
5. Create the working branch for the first version: `git switch -c feat/v1`.

## 8. Show it running

Start `pnpm dev` in the background, open `http://localhost:3000` for the person, and say what they should see (the service name in the chosen colors). Stop the server when you're done with it.

## Finish

1. Set `stage` to `"scaffold"` and `updatedAt` in `.bumpist/state.json`; validate it and `.bumpist/decisions.json`.
2. Tell the person in a few plain lines what now exists, and list `제가 정한 것`. No human check here; the next stage is `/bumpist:plan`. Don't start it.

## Rules

- Copy configuration from bumpist-code's templates; don't write your own versions (CORE-001, rules/10-guardrails).
- Secrets only in `.env.local`. Never commit it, print it or paste it into chat.
- If a step fails twice, follow `/bumpist:start`'s "When something goes wrong".
