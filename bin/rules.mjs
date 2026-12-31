import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createInterface } from "node:readline";

// Match the instruction and its trigger on the same line.
const lite = {
  routing: "Follow project rules. Handle simple tasks directly. Use Lite for routine work and `flow-router` for ambiguous, mixed, stalled or other risky tasks.",
  fullRoute: "Skip Lite and `flow-router` for these clear single tasks only. High-risk implementation (payments, concurrency, idempotency) → `tdd`. High-risk or flaky bugs, timing issues, competing causes or a failed fix → `diagnosing-bugs`. If unlisted, try `~/.flow-kit/vendor/flat/<skill>/SKILL.md`.",
  planning: "Use `flow-router` for collaborative planning, active Plan mode, approval pauses and plan handoffs. Preserve the plan and permissions.",
  scope: "Keep analysis and review read-only. Skills never authorize commits, publishing or external writes.",
  review: "Read `code-review-lite` before inspecting changes for any review. Keep the same scope on escalation.",
  investigation: "Read `~/.flow-kit/vendor/pstack/<skill>/SKILL.md` directly for `how` (behavior), `why` (history), `architect` (ownership), `blast-radius` (impact) and `unslop` (editing). Skip local wrappers unless unavailable. Honor an explicit source. Choose one provider per skill. Use Matt for `tdd`, complex diagnosis and full reviews. For `teach`, use pstack to explain existing work and Matt for ongoing lessons. Keep host rules and model. Delegation requires explicit authorization. For history plus impact read both skills with `flow-router` in one call.",
  reuse: "Load skills and references only as needed. Batch reads and reuse evidence.",
  cleanup: "Use `simplify-lite` for local cleanup. Preserve behavior and retest.",
};

const triggers = {
  fullRoute: /^(?=.*\btdd\b(?!-lite))(?=.*\bdiagnosing-bugs\b(?!-lite))(?=.*(?:skip\s*lite|跳过\s*lite))/i,
  routing: /^(?!\s*(?:-\s*)?Skip Lite)(?=.*flow-router)(?=.*(?:mixed|high.risk|risky|stalled|ambiguous|高风险|受阻|选择不明))/i,
  planning: /^(?=.*flow-router)(?=.*(?:collaborative planning|plan mode|plan handoff|协作规划|计划接续|接续已有计划|Plan\s*模式))/i,
  scope: /^(?=.*(?:analysis|review|分析|审查))(?=.*(?:read.only|只读))/i,
  review: /^(?=.*code-review-lite)(?=.*(?:before|first|先读|先用|先看|审查前))/i,
  investigation: /^(?=.*\bhow\b)(?=.*\bwhy\b)(?=.*architect)(?=.*blast-radius)(?=.*(?:history|历史|impact|影响))/i,
  reuse: /(?:reuse (?:unchanged|evidence|existing)|复用.*(?:证据|技能|规则)|不重读|按需.*(?:读取|复用))/i,
  cleanup: /^(?=.*simplify-lite)(?=.*(?:cleanup|redundan|精简|冗余|清理))/i,
};

function digest(text) {
  return createHash("sha256").update(text.replaceAll("\r\n", "\n")).digest("hex");
}

const fullText = fs.readFileSync(new URL("../rules/AGENTS.md", import.meta.url), "utf8").replaceAll("\r\n", "\n").trimEnd();
// Pre-checksum releases. A title or a fence alone does not establish ownership.
const knownTemplates = new Set([
  digest(fullText),
  "2703d92b0c744a5232e39501de95f1f71832a8afa41eefd8e270c19e85dbe4d9", // First dual-source template
  "3ccd7b0ce5a478dc11c063c3f3e69ba7461c042117d5be088deb7a43a6b6d587", // Last bundled pstack template
  "5b71916da28347f1d7d666e3d3296c9a85225cde6743d407b5ae88a2013952a2", // Joint Router and full skill
  "ba02cd507167f2ebd3c76de8723f157fce6e1bb185e3020ad802efc70a341d48", // First Plan template
  "f1a0fa67340fa409acadb796ab0d8c2dd734dcfa89061c133c375a537ebcb8f6", // 961b6a9
  "a7fb74ef4b4c2c62d0926f7ff88e9508f576ef5c6db3d15b05735e55806c6932", // 1634d34
  "70a45a455d9f95cd7d5886929b4f8602adebd152288f6b49015e4b287976d060", // 89bd596
  "8e99365197cd2e9c142453f6708a759f13be0a7791f0fca21f19d537393f3ec4", // 192d2f7
  "a75bd6acc37154c2eb8945a2f886e2a44c76cd4624cf4c9a786d8a2376735c24", // 5e64e3d
  "9ece3cf03c7aeabe4c5991968719662f343e7bd8dccee9c2b5217d5bbabebee8", // 7c328f1
  "3564c42834c78fe31cbd986d82d0a31afe34a2db291ba07fc2914e5e469ca985", // 0047562
  "d8cfd810388542a6f2c209409f4e4fd460a3dd65a4777d2afdc3d6a511536a28", // 30535d9
]);

function instructionLines(text) {
  let fence = "";
  let comment = false;
  let hiddenMarker = false;
  const lines = text.split(/\r?\n/).map(line => {
    if ((fence || comment) && /<!--\s*flow-kit\b/i.test(line)) hiddenMarker = true;
    if (comment || (!fence && /^\s*<!--/.test(line))) {
      comment = !line.includes("-->");
      return "";
    }
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (marker?.startsWith(fence) && marker === line.trim()) fence = "";
      return "";
    }
    if (marker) fence = marker;
    return marker || /^\s*(?:>|<!--)/.test(line) ? "" : line;
  });
  return fence || comment || hiddenMarker ? null : lines;
}

// Coverage can be approximate. Rewriting requires a complete known sentence.
const manualRules = [
  ["遵循用户指定的流程。未指定时，根据目标、交付物、风险和已有证据自主选择技能，无需用户点名。", "用户指定流程优先，否则按目标、交付物、风险和证据自主选技能。"],
  ["简单任务直接做，明确的专项任务优先用专项技能，低风险工程任务优先用匹配的 Lite 技能。", "专项任务优先用专项技能。"],
  ["选择不明、多个独立目标、高风险、排查受阻、修复验证失败、选模型或判断换窗时读 `$flow-router`。", "选技能有疑问、选模型或判断换窗时也读 `$flow-router`。"],
  ["与已确定要用的技能、必要引用合并为一次读取。范围、风险或证据变化时复判。", "一次读齐所需技能和引用。范围、风险或证据变化时复判。"],
  ["协作规划、已进入 Plan 模式、要求确认后再实施或接续已有计划时，按 `$flow-router` 的 `references/planning.md` 处理。", "规划遵循 Router 的 `references/planning.md`。"],
  ["复用现有计划和已读规则，仅在选择或切换规划方式时读取 `platforms.md`。", "仅在选择或切换规划方式时读取 `platforms.md`。"],
  ["审查代码、文档、补丁或 PR（含“审一下”、Review）时，先读 `$code-review-lite` 再看改动。单文件也适用。升级时保留原范围。", "“审一下”和 Review 涵盖代码、文档、补丁和 PR，单文件也适用。"],
  ["工程分析用内置 pstack。", "工程分析用 pstack。"],
  ["Use `how` for behavior, `why` for history, `architect` for ownership and `blast-radius` for impact. Combine history and impact with `flow-router`.", ""],
  ["工程分析直接读 Flow Kit 内置的 pstack 技能。运行流程用 `how`，历史原因用 `why`，职责边界用 `architect`，影响范围用 `blast-radius`。同时问历史和影响时，一次读齐 Router、`why` 和 `blast-radius`，复用证据。", "工程分析用 pstack。"],
  ["要求精简代码、清理冗余注释时用 `$simplify-lite`。实现或修复验证通过后，若本次改动仍有冗余，再用它做局部减负。保持行为不变，修改后复验。", "精简包括冗余注释。实现或修复验证通过后只清理本次改动的冗余。"],
  ["只要求分析或审查时保持只读。技能中的提交、发布和外部写入步骤不代表用户授权。", ""],
  ["合并独立查询、读取和验证。", "合并独立查询和验证。"],
  ["按需扩读，不重读仍有效的证据和技能。", ""],
];

function migrateBullet(line) {
  let content = line.slice(2);
  if (content === "Follow project rules. Handle simple tasks directly. Use Lite for routine work and `flow-router` for mixed, risky or stalled tasks and failed fixes.") return "";
  if (Object.values(lite).includes(content)) return "";
  if (content === lite.routing + " " + lite.fullRoute) return "";
  if (digest(content) === "47e9e5d207baadf08e80b599730e785fcbae96444ff2383f17a4267ba6f77497") return ""; // Joint route
  for (const [from, to] of manualRules) {
    content = content.replaceAll(from, (match, index) => index === 0 || content[index - 1] === "。" ? to : match);
  }
  return content ? "- " + content : "";
}

const ruleReference = /\b(?:flow-router|code-review-lite|simplify-lite|blast-radius)\b/i;

function isRuleSection(lines, index) {
  if (/^#+ Flow Kit(?: 规则| Workflow)?$/i.test(lines[index])) return true;
  if (!/^#+ 技能与上下文$/.test(lines[index])) return false;
  for (let i = index + 1; i < lines.length && !/^#+ /.test(lines[i]); i++) {
    if (lines[i].startsWith("- ") && ruleReference.test(lines[i])) return true;
  }
  return false;
}

function cleanRules(text, lines) {
  const raw = text.split(/(?<=\n)/);
  const candidates = [];
  const reviewLines = [];
  let blockLine;
  let managed = false;
  // Exclude managed content from both section detection and manual edits.
  for (let i = 0; i < lines.length; i++) {
    if (raw[i]?.startsWith("<!-- flow-kit:start -->")) {
      blockLine ??= i;
      managed = true;
    }
    if (raw[i]?.startsWith("<!-- flow-kit:end -->")) managed = false;
    if (managed) lines[i] = "";
  }
  let section = false;
  let anchor;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^#+ /.test(line)) section = isRuleSection(lines, i);
    if (section && line.startsWith("- ") && line.length > 2) {
      let next = i + 1;
      while (next < raw.length && !raw[next].trim()) next++;
      if (/^[ \t]+\S/.test(raw[next] || "")) continue;
      const after = migrateBullet(line);
      if (line !== after) {
        candidates.push({ line: i + 1, before: line, after });
        lines[i] = after;
      } else if (ruleReference.test(line)) {
        reviewLines.push(i + 1);
      }
    }
    if (line !== "# Flow Kit — Adaptive Engineering Workflow") continue;
    for (const length of [fullText.split("\n").length, 12, 11, 10]) {
      const candidate = raw.slice(i, i + length).join("").replace(/\r?\n$/, "");
      if (knownTemplates.has(digest(candidate))) {
        anchor ??= i;
        raw.fill("", i, i + length);
        lines.fill("", i, i + length);
        i += length - 1;
        break;
      }
    }
  }
  // If a partial personal match would suppress the managed replacement, keep the original.
  const covered = Object.values(triggers).filter(trigger => lines.some(line => trigger.test(line)));
  const edits = candidates.filter(({ line, before, after }) => {
    if (covered.some(trigger => trigger.test(before))) {
      reviewLines.push(line);
      return false;
    }
    const index = line - 1;
    anchor = Math.min(anchor ?? index, index);
    raw[index] = after ? after + raw[index].slice(before.length) : "";
    return true;
  });
  return {
    text: raw.join(""),
    offset: anchor === undefined ? undefined : raw.slice(0, anchor).join("").length,
    migration: edits.length ? { line: (blockLine ?? anchor) + 1, edits } : undefined,
    reviewLines: reviewLines.sort((a, b) => a - b),
  };
}

const oldPointer = [
  "## Flow Kit Workflow",
  "",
  "- Use `flow-router` for mixed or risky tasks. Start reviews with `code-review-lite`. Use `simplify-lite` for local cleanup.",
  "- Project-specific tracker, verification gates, and high-risk paths live in `.agents/flow-project.md`.",
].join("\n");

function readBlocks(text) {
  const blocks = [];
  let markers = 0;
  const fence = /^<!-- flow-kit:start -->\r?\n([\s\S]*?)\r?\n<!-- flow-kit:end -->(?=\r?$)/gm;
  for (const match of text.matchAll(fence)) {
    const meta = /^<!-- flow-kit:(lite|full|project):([012]):([a-f0-9]{64}) -->\r?\n/.exec(match[1]);
    markers += 2;
    const start = match.index;
    const end = start + match[0].length;
    if (!meta) {
      const profile = match[1].replaceAll("\r\n", "\n") === oldPointer ? "project" : "full";
      if (profile === "full" && !knownTemplates.has(digest(match[1]))) return { status: "unknown" };
      blocks.push({ start, end, profile, body: match[1], gap: 0 });
      continue;
    }
    markers++;
    const [, profile, gap, hash] = meta;
    const body = match[1].slice(meta[0].length);
    if (digest([profile, gap, body].join("\n")) !== hash) return { status: "modified" };
    blocks.push({ start, end, profile, gap: Number(gap), body });
  }
  if ((text.match(/<!--\s*flow-kit\b/gi) || []).length !== markers) return { status: "malformed" };
  return { blocks };
}

function withoutBlock(text, block) {
  const before = text.slice(0, block.start);
  const after = text.slice(block.end);
  const gap = new RegExp(`(?:\\r?\\n){${block.gap}}$`);
  const prefix = before.replace(gap, "");
  const suffix = after.replace(/^\r?\n/, "");
  return prefix + (prefix && !prefix.endsWith("\n") && suffix ? after : suffix);
}

function render(profile, body, gap, eol) {
  const hash = digest([profile, gap, body].join("\n"));
  return [
    "<!-- flow-kit:start -->",
    `<!-- flow-kit:${profile}:${gap}:${hash} -->`,
    body,
    "<!-- flow-kit:end -->",
  ].join("\n").replace(/\r?\n/g, eol);
}

function ruleBody(profile, missing, lines) {
  if (profile === "project") {
    const items = ["routing", "fullRoute", "planning", "review", "cleanup"].filter(key => missing.includes(key)).map(key => "- " + lite[key]);
    if (!lines.some(line => line.includes(".agents/flow-project.md"))) items.push(oldPointer.split("\n").at(-1));
    return items.length ? ["## Flow Kit Workflow", "", ...items].join("\n") : "";
  }
  if (profile === "lite") {
    const items = missing.map(key => lite[key]);
    if (missing[0] === "routing" && missing[1] === "fullRoute") {
      items.splice(0, 2, lite.routing + " " + lite.fullRoute);
    }
    return "- " + items.join("\n- ");
  }
  const full = fullText.split("\n");
  const [title, , ...items] = full;
  const remaining = items.filter(item => {
    const key = Object.keys(triggers).find(k => triggers[k].test(item));
    if (key) return missing.includes(key);
    return !lines.some(line => line.trim() === item.trim());
  });
  if (!remaining.length) return "";
  if (remaining.length === items.length) return full.join("\n");
  return [title, "", ...remaining.map(line => line.replace(/^(?:\d+\.|   -) /, "- "))].join("\n");
}

export function manageRules(client, opts = {}) {
  if (client.pluginTarget) {
    const file = path.join(client.pluginTarget, "rules", "AGENTS.md");
    return { path: file, status: fs.existsSync(file) ? "plugin" : "plugin-missing" };
  }
  const file = client.rulesFile;
  const result = { path: file, action: "KEEP_RULES" };
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) return { ...result, status: "unsupported" };
  const bytes = stat && fs.readFileSync(file);
  const original = bytes?.toString("utf8") || "";
  if (bytes && (original.includes("\0") || !bytes.equals(Buffer.from(original)))) {
    return { ...result, status: "unsupported" };
  }
  const bom = original.startsWith("\uFEFF") ? "\uFEFF" : "";
  const text = original.slice(bom.length);
  let lines = instructionLines(text);
  if (!lines) return { ...result, status: "malformed" };
  let parsed = readBlocks(text);
  if (parsed.status) return { ...result, status: parsed.status };
  const project = client.id === "workspace";
  if (parsed.blocks.some(block => (block.profile === "project") !== project)) return { ...result, status: "unknown" };
  if (parsed.blocks.length > 1 && !opts.clean) return { ...result, status: "duplicate" };
  const cleaned = opts.clean ? cleanRules(text, lines) : { text };
  if (opts.dryRun && cleaned.reviewLines?.length) result.reviewLines = cleaned.reviewLines;
  if (cleaned.text !== text && parsed.blocks.length) {
    parsed = readBlocks(cleaned.text);
    if (parsed.status) return { ...result, status: parsed.status };
  }
  const [block, ...duplicates] = parsed.blocks;
  const source = duplicates.reduceRight(withoutBlock, cleaned.text);
  const personal = block ? withoutBlock(source, block) : source;
  if (opts.clean || block) lines = instructionLines(personal);
  const keys = Object.keys(lite);
  const missing = keys.filter(key => !lines.some(line => triggers[key].test(line)));
  const requested = opts.rules === "keep" ? null : opts.rules;
  const profile = project ? "project" : requested || (opts.clean ? "lite" : block?.profile) || "lite";
  const body = missing.length || project ? ruleBody(profile, missing, lines) : "";
  let status = missing.length === keys.length ? "missing" : missing.length ? "partial" : "personal";
  if (block) status = body && block.body.replaceAll("\r\n", "\n") === body ? "current" : "outdated";
  Object.assign(result, { status, profile });
  if (cleaned.migration) result.status = "manual";
  else if (!block) result.missing = missing;
  if (result.status === "current") result.action = "RULES_CURRENT";
  if (opts.rules === "keep" || !(opts.sync || opts.remove || (block && opts.update))) {
    if (body && status !== "current") {
      result.suggestion = `flow-kit rules sync --agents ${client.id} --rules ${profile} --dry-run`;
    }
    return result;
  }

  let next = personal;
  if (!opts.remove && body) {
    const eol = text.includes("\r\n") ? "\r\n" : "\n";
    if (block) {
      next = source.slice(0, block.start) + render(profile, body, block.gap, eol) + source.slice(block.end);
    } else if (cleaned.offset !== undefined) {
      const before = personal.slice(0, cleaned.offset);
      const after = personal.slice(cleaned.offset);
      const gap = after && before.endsWith(eol + eol) ? 1 : 0;
      const trailing = after || text.endsWith("\n") ? eol.repeat(gap + 1) : "";
      next = before + render(profile, body, gap, eol) + trailing + after;
    } else {
      const gap = !personal ? 0 : personal.endsWith("\n") ? 1 : 2;
      next = personal + eol.repeat(gap) + render(profile, body, gap, eol) + eol;
    }
  }
  if (next === text) return result;
  if (result.status === "current" && !opts.remove) result.status = "outdated";
  result.action = opts.remove ? "STRIP_RULES_BLOCK" : "UPDATE_RULES";
  if (opts.dryRun) return { ...result, preview: opts.remove ? "" : body, migration: cleaned.migration };
  if (stat) {
    result.backupPath = path.join(opts.batchDir, client.id, path.basename(file));
    fs.mkdirSync(path.dirname(result.backupPath), { recursive: true });
    fs.copyFileSync(file, result.backupPath, fs.constants.COPYFILE_EXCL);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bom + next, "utf8");
  return result;
}

export async function promptRules(clients) {
  const files = clients.filter(client => client.rulesFile);
  if (!files.length) return {};
  for (const client of files) {
    console.error(`${client.label}: ${manageRules(client).status} (${client.rulesFile})`);
  }
  const menu = "Rules: [Enter] Sync (lite recommended for new installs), [l]ite, [f]ull, [p]review, [k]eep, [c]lean known rules + lite";
  console.error(menu);
  const input = createInterface({ input: process.stdin, output: process.stderr });
  try {
    for await (const line of input) {
      switch (line.trim().toLowerCase()) {
        case "": return { sync: true };
        case "l": return { rules: "lite" };
        case "f": return { rules: "full" };
        case "k": return { rules: "keep" };
        case "c": return { clean: true };
        case "p":
          for (const client of files) {
            const plan = manageRules(client, { sync: true, dryRun: true });
            console.error(`${client.label} (${plan.profile || plan.status}): ${plan.action}`);
            if (plan.preview) console.error(plan.preview);
            const clean = manageRules(client, { sync: true, clean: true, dryRun: true });
            if (clean.migration) {
              console.error(`Clean would migrate lines ${clean.migration.edits.map(edit => edit.line).join(", ")}.`);
              console.error(`Preview edits with flow-kit rules sync --clean --dry-run --agents ${client.id}`);
            }
          }
          break;
      }
      console.error(menu);
    }
    return { rules: "keep" };
  } finally {
    input.close();
  }
}
