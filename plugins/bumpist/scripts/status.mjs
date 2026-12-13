#!/usr/bin/env node
// Where the service is in the pipeline, in plain words, from the files in .bumpist/.
//   node status.mjs [service-folder] [--json]
// A stage is done when state.stage has reached it. A stage with a human check also needs an
// approval from the current run (not older than the latest metrics run's startedAt), so going
// back for a change or a next version asks the person again. build and verify also need every
// task done (/bumpist:verify and the ship check add tasks when something has to be fixed).
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const STAGES = [
  { id: "brief", label: "인터뷰", gate: true, does: "누가 쓰고 무엇이 성공인지 정해요" },
  { id: "spec", label: "기획", gate: true, does: "기능 우선순위와 데이터를 정해요" },
  { id: "design", label: "화면 설계", gate: true, does: "화면과 색을 정하고 미리 봐요" },
  { id: "scaffold", label: "세팅", gate: false, does: "프로젝트를 만들고 처음 띄워 봐요" },
  { id: "plan", label: "작업 나누기", gate: false, does: "만들 것을 작은 작업으로 쪼개요" },
  { id: "build", label: "만들기", gate: false, does: "화면을 하나씩 만들어요" },
  { id: "verify", label: "검사", gate: false, does: "규칙과 화면을 검사해요" },
  { id: "ship", label: "내보내기", gate: true, does: "미리보기 링크로 확인하고 공개해요" },
  { id: "retro", label: "회고", gate: false, does: "다음 서비스를 위한 교훈을 남겨요" },
];
const ORDER = STAGES.map((s) => s.id).concat("learn");

const readJson = (p) => {
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return { invalid: true };
  }
};

export function status(dir) {
  const ws = join(dir, ".bumpist");
  const state = readJson(join(ws, "state.json"));
  const tasksDoc = readJson(join(ws, "tasks.json"));
  const quality = readJson(join(ws, "quality.json"));
  const decisionsDoc = readJson(join(ws, "decisions.json"));
  const metrics = readJson(join(ws, "metrics.json"));

  const tasks = Array.isArray(tasksDoc?.tasks) ? tasksDoc.tasks : [];
  const open = tasks.filter((t) => !t.done);
  const reached = ORDER.indexOf(state?.stage);
  const approvals = Array.isArray(state?.approvals) ? state.approvals : [];
  const runs = Array.isArray(metrics?.runs) ? metrics.runs : [];
  const runStart = Date.parse(runs.at(-1)?.startedAt ?? "");
  const current = (a) => Number.isNaN(runStart) || Date.parse(a?.at ?? "") >= runStart;

  const stages = STAGES.map((s) => {
    const approval = [...approvals].reverse().find((a) => a?.stage === s.id && current(a));
    let done = reached >= ORDER.indexOf(s.id) && (!s.gate || Boolean(approval));
    if ((s.id === "build" || s.id === "verify") && open.length) done = false;
    return { ...s, done, approvedBy: approval?.by, approvedAt: approval?.at };
  });
  // A stage only counts as done when every stage before it is done too.
  let blocked = false;
  for (const s of stages) {
    if (blocked) s.done = false;
    if (!s.done) blocked = true;
  }
  const next = stages.find((s) => !s.done) ?? null;
  const decisions = Array.isArray(decisionsDoc?.decisions) ? decisionsDoc.decisions : [];
  const failed = Array.isArray(quality?.checks)
    ? quality.checks.filter((c) => c.status === "failure" && c.blocking !== false).map((c) => c.id)
    : [];

  return {
    started: Boolean(state),
    invalid: Boolean(state?.invalid),
    guide: state?.guide ?? null,
    stages: stages.map(({ id, label, done, approvedBy, approvedAt, does, gate }) => ({ id, label, done, gate, does, approvedBy, approvedAt })),
    next: next ? next.id : null,
    tasks: { done: tasks.length - open.length, total: tasks.length, open: open.map((t) => t.title) },
    quality: quality && !quality.invalid ? { commit: quality.commit, failed, previewUrl: quality.previewUrl ?? null } : null,
    decisions: { total: decisions.length, byPipeline: decisions.filter((d) => d.by === "pipeline").length },
  };
}

function print(s) {
  const lines = [];
  if (!s.started) {
    lines.push("아직 시작하지 않았어요. /bumpist:start 로 아이디어 한 줄부터 시작해요.");
    return lines.join("\n");
  }
  if (s.invalid) return ".bumpist/state.json 을 읽을 수 없어요. /bumpist:start 를 실행하면 고칠 방법을 알려 드려요.";
  lines.push("진행 상황");
  s.stages.forEach((st, i) => {
    const mark = st.done ? "✓" : st.id === s.next ? "→" : " ";
    const who = st.done && st.approvedBy ? ` (확인: ${st.approvedBy})` : "";
    const now = st.id === s.next ? `  ← 지금 할 차례: ${st.does}` : "";
    lines.push(` ${mark} ${i + 1}. ${st.label}${who}${now}`);
  });
  if (s.tasks.total) lines.push("", `작업: ${s.tasks.total}개 중 ${s.tasks.done}개 완료`);
  if (s.quality) {
    lines.push(s.quality.failed.length ? `검사: 통과하지 못한 항목 ${s.quality.failed.join(", ")}` : "검사: 마지막 검사를 모두 통과했어요");
    if (s.quality.previewUrl) lines.push(`미리보기: ${s.quality.previewUrl}`);
  }
  if (s.decisions.total)
    lines.push(`결정: ${s.decisions.total}건 (규칙이 정한 것 ${s.decisions.byPipeline}건은 언제든 바꿀 수 있어요)`);
  lines.push("", s.next ? "이어서 하려면 /bumpist:start 또는 \"이어서 해 줘\"" : "모든 단계를 마쳤어요.");
  return lines.join("\n");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const dir = resolve(args.find((a) => !a.startsWith("--")) ?? ".");
  const s = status(dir);
  console.log(json ? JSON.stringify(s, null, 2) : print(s));
}
