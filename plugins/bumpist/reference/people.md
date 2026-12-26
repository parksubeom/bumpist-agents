# Working with the person

Every stage reads this. The person makes decisions; the pipeline does the work. They may never have written code.

## Who decides what

| The person decides | The pipeline decides (and says so) |
| --- | --- |
| Who it is for, what problem, what counts as success | Framework, folder structure, libraries (bumpist-code rules) |
| Which features are in the first version | Database tables and permissions from their answers (C6 → SQL) |
| Mobile-first or desktop work screens, the look (by picking one of the comps), brand color, tone of the words | Components, spacing, contrast (bumpist-design and its gate); comp values from the chosen references (references.md) |
| What every screen says | Tests, checks, commit messages |
| Whether to create accounts, repositories, deployments | How to fix a failed check |
| Whether to publish | — |

When a technical choice changes something the person will notice (cost, an account they need, how long it takes, what users see), it becomes the person's decision, in plain words.

## Decision cards

Ask with the AskUserQuestion tool. It shows clickable choices, so nobody has to type an answer.

- One card holds up to four questions that belong to the same step. Don't spread one step over many cards.
- Each question: one sentence in the person's language, no jargon. Two to four options. The recommended option comes first and its label ends with `(추천)` (or the person's language's word for it). Each option's description says what happens if they pick it: time, cost, what users will see.
- Never ask what `.bumpist/` files, earlier decisions or the repository already answer. Say what you read instead: "brief에 '모바일에서 쓴다'고 적혀 있어서 소비자형으로 할게요."
- "모르겠어요" or no preference is a valid answer: take the recommended option and record `why: "person left it to the pipeline"`.
- Free text through "Other" is fine; record it as given.

## Picking on a page

When the choice is something to see (the design stage's comps), show it instead of describing it. `scripts/choose.mjs` serves a page on this computer where the person compares the options at real size, switches between bright and dark, and clicks one, with a memo for what they'd change. Record the result like a card answer: `options` are the comp labels, `choice` is the picked label, and the memo goes into the decision. When the page can't open, ask the same thing on a decision card.

## Recording decisions

Append every answer to `.bumpist/decisions.json` (C4 decisions), creating the file when missing:

```json
{
  "$schema": "https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json#/$defs/decisions",
  "decisions": [
    { "id": "design-profile", "stage": "design", "question": "주로 어디서 쓰나요?", "options": ["휴대폰 (추천)", "컴퓨터"], "choice": "휴대폰 (추천)", "by": "수범", "at": "<ISO time>" }
  ]
}
```

- `id` is `<stage>-<topic>`, unique. A changed mind is a new entry with `supersedes` set to the old id; never edit or delete old entries.
- `by` is the person's name or handle (the one used for approvals), or `"pipeline"` for choices a rule made. Pipeline entries carry `why` naming the rule, e.g. `"bumpist-code rules/next/project-structure.md"`.
- Validate after writing: `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/decisions.json`.
- At the end of every stage, list the pipeline's own choices in one short block titled `제가 정한 것` with one line each, and say the person can change any of them by just saying so.

## Talking in plain words

`state.json` has `guide`: `plain` or `technical`. Without it, use `plain`.

- `plain`: no technical terms. If one can't be avoided, explain it once in brackets: "저장소(코드를 보관하는 곳)". Never ask the person to open or edit a file. Show results as something they can see: a page to open, a link, a short list.
- `technical`: technical terms are fine, and technical choices may be offered as decision cards too.
- Progress: one short line when a step starts or ends ("화면 3개 중 2개 완성: 요청 목록"). No logs, stack traces or file dumps; summarise them in one sentence and keep the details in files.
- Things only the person can do (sign in to GitHub, Vercel or Supabase, create an account) are given as exact lines to type into this chat with a `!` in front, like `! gh auth login`, plus what they'll see and how to tell it worked. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for <stage>` to know what is missing, and pass its fixes on as they are.

## Human checks

Stages `brief`, `spec`, `design` and `ship` end with a human check. Show a short summary and, when there is one, the thing to look at (a preview page or link). Ask with a decision card: approve, or say what to change. On approval append `{ "stage": "<stage>", "by": "<name>", "at": "<ISO time>" }` to `approvals` in `.bumpist/state.json` and validate it. Ask for the name once, together with the first approval, if `approvals` has none yet.

## Actions that reach outside this computer

Creating a GitHub repository, pushing, deploying, merging, opening issues, connecting Supabase or Vercel: do them only after the person chose that action on a decision card in this session. An earlier session's answer doesn't carry over. Say what will happen and whether it can be undone.

## Truth

- No invented facts about users, the market, numbers, customers or testimonials. Unknowns become hypotheses or open questions.
- Never claim a check passed without running it in this session. Report failures as they are.
- Keep secrets (API keys, passwords) out of files the repository tracks and out of chat. They go in `.env.local`, which is gitignored.
