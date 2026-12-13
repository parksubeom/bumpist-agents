---
name: ship
description: Stage 8 of the Bumpist pipeline. Put the verified service online as a private preview (Vercel), open the pull request that bumpist-ship's CI checks, let the person try it and decide - publish, change something, or wait - and on approval merge and deploy to production. Use when the user runs /bumpist:ship or a service has passed verify.
---

# Bumpist stage 8 — ship

The person tries the real service and decides whether it goes public. Everything here reaches outside this computer, so each action happens only after a decision card in this session. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md` first.

## Before you start

1. `stage` must be `"verify"`, and `.bumpist/quality.json` must have no blocking failure for the current commit (`git rev-parse --short HEAD`, or the commit before the `.bumpist/` commit). Otherwise stop and point to `/bumpist:start`.
2. `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for ship`.
3. Vercel: `npx vercel whoami`. If it fails, the person signs in: `! npx vercel login` (a browser opens; a free Hobby account is enough for a personal project). Check again after.

## 1. Preview (one card)

Ask:

- "직접 써 볼 수 있는 미리보기 주소를 만들까요?": `만들기 (추천: 인터넷에 올리지만 주소는 본인만 열 수 있어요)` or `지금은 안 하기`.
- With a GitHub repository: the same answer also covers pushing the branch and opening a pull request (say so in the option's description).

Record `ship-preview`. Then:

1. `npx vercel link --yes --project <English name>`. It writes `.vercel/project.json` and adds `.vercel` to `.gitignore`.
2. Settings the app needs on Vercel, for `preview` and `production`: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from `.env.local` (pipe the value: `npx vercel env add <NAME> <environment>` reads it from standard input; don't print it), or `BUMPIST_DATA=preview` for preview-only data (preview environment only). A service role key, if the service has one, the person adds themselves in the Vercel dashboard (Settings → Environment Variables); you never handle it.
3. Supabase sign-in links must be allowed to return to the new address. Guide the person: Supabase → Authentication → URL Configuration → add `https://*.vercel.app/**` to Redirect URLs for now.
4. **With a GitHub repository**, deploy through bumpist-ship's `deploy.yml` (ADR-006): previews for pull requests, production when main changes.
   1. Write `.github/workflows/deploy.yml` exactly as bumpist-ship's README shows (`environment` is production on push, preview otherwise), and `vercel.json` with `{ "git": { "deploymentEnabled": false } }` so Vercel doesn't deploy a second time on its own. Record the pipeline decision `ship-deploy` with `why: "bumpist-ship deploy.yml (ADR-006)"`.
   2. Repository secrets. `gh secret set VERCEL_ORG_ID --body <orgId>` and `gh secret set VERCEL_PROJECT_ID --body <projectId>` from `.vercel/project.json` (identifiers, not passwords). The token only the person can make: guide them to https://vercel.com/account/tokens → Create Token (named after the service) → copy it, then type `! gh secret set VERCEL_TOKEN` in this chat and paste it when asked; the input stays hidden. Never ask for the token in chat. Check that all three exist with `gh secret list`.
   3. Commit (`ci: 미리보기와 운영 배포 연결`), `git push -u origin <branch>`, then `gh pr create --base main --head <branch>` with a title in Conventional Commits form and a body that has the brief's single job, the screens and the check results from `quality.json` as a short table.
   4. `gh pr checks --watch`. The preview address is in the pull request comment that starts with `<!-- bumpist-ship:deploy -->` (`gh pr view --json comments`) and in the deploy job's log as `Deployed to <url>`. If CI fails, treat it like a verify failure: add `from: "verify"` tasks, set `stage` to `"build"`, and tell the person you'll fix it. If the deploy fails, read its log (a missing secret or setting is the usual cause), fix it and push again.
5. **Without a repository**: `npx vercel deploy --yes`; the last line is the preview address. Record `ship-deploy` with `why: "no GitHub repository; Vercel CLI from this computer"`.
6. Put the preview address in `.bumpist/quality.json` as `previewUrl` and, if empty, the latest metrics run's `firstPreviewAt`.

## 2. Human check (one card)

Open the preview address for the person and tell them what to try: the brief's single job from start to finish, an empty list, a wrong input. Then ask:

- "써 보니 어떤가요?": `공개해도 좋아요 (추천)`, `고칠 점이 있어요`, `나중에 공개할게요`.
- "화면 완성도는 어떤가요?": `아주 좋아요`, `좋아요`, `보통이에요`, `아쉬워요`. Store it as `visualQa.human` in the latest metrics run (100, 80, 60, 40). It's compared with impeccable's score to learn whether that score can be trusted (ADR-012).

If data is preview-only, the first option is `공개하려면 먼저 데이터 저장 연결하기 (추천)` instead: record a decision that supersedes `scaffold-data`, run only stage 4's "Data → Supabase" steps, add any tasks it needs, and go back to build.

- **Changes**: turn each into a task with `from: "person"` (ask follow-up questions on a card if it's vague), count it in `humanEdits` for its screen, record the decision, set `stage` to `"build"`, commit `.bumpist/`. `/bumpist:start` continues with build and verify, and comes back here.
- **Later**: record it and stop. The preview stays as it is.

## 3. Publish

Only after `공개해도 좋아요` in this session:

1. Append `{ "stage": "ship", "by": "<name>", "at": "<ISO time>" }` to `approvals`, set `stage` to `"ship"` and `updatedAt`, validate, and commit `.bumpist/` on the branch; push it.
2. With a repository: wait for CI and the preview deploy to pass, then `gh pr merge --squash --delete-branch`, `git switch main`, `git pull`. The merge starts `deploy.yml` for production: find the run (`gh run list --workflow deploy.yml --branch main --limit 1`), `gh run watch <id>`, and read the public address from `gh run view <id> --log` (`Deployed to <url>`).
3. Without a repository: `git switch main`, `git merge --squash <branch>`, commit, then `npx vercel deploy --prod --yes`. The last line is the public address.
4. Guide the person to add the public address to Supabase's Site URL and Redirect URLs.
5. Write the time into the latest metrics run's `firstProductionAt` (it gets committed by the retro stage).
6. Tell the person: the public address, that it can be undone ("되돌려 줘" runs `npx vercel rollback`, which puts the previous production deployment back), and what comes next (`/bumpist:retro`, a short look back). Don't start it.

## Rules

- Never deploy to production, merge, or push to `main` without `공개해도 좋아요` from this session.
- If a command fails, explain it in one sentence and retry once; then follow `/bumpist:start`'s "When something goes wrong". Never force-push.
- Secrets: only through standard input or the dashboard, never in arguments, files the repository tracks or chat.
