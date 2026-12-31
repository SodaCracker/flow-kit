// Opt in explicitly. Each synthetic case starts a fresh, metered Codex conversation.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const cases = {
  direct: "把“参与活动即可获得一份奖励”压缩到八个汉字以内，保留原意，只给一句文案。",
  small: "审一下这份单文件补丁。说明要求零值保持为 0。count.js 将 return n ?? 1 改成了 return n || 1。给出最重要的问题。",
  full: "Review 以下四文件补丁，目标是全链路统一到秒。a.js 新增 export const ttlSeconds=30，b.js 新增 send(ttlSeconds)，c.js 新增 setTimeout(expire, ttlSeconds)，d.js 新增 showSeconds(ttlSeconds)。在当前会话给出结论。",
  history: "为什么当初要把颜色索引改成从 1 开始？如果改回 0 会影响谁？证据是变更记录写着“为旧设备保留 0 表示未知颜色”，导出端原样写入索引，旧设备遇到 0 会隐藏色块。请分开说明历史和影响范围。",
  how: "帮我梳理这个工程的运行流程。入口调用 load，load 先查内存，命中即返回，未命中才查磁盘并回填。第二次读取同一个键会走哪条路径？",
  architect: "帮我划分工程中的模块边界和职责。导入器、预览器、导出器都要解析相同的颜色格式。解析和展示各归谁？只给架构建议。",
  why: "为什么当初把导出文件名里的冒号换成了短横线？变更记录 r42 说“避免 Windows 写文件失败”，r57 仅改了时间格式。有人说这次替换是为了排序。请根据这些记录解释当时的动机和证据边界。",
  impact: "只做影响范围分析。计划把导出记录中的缺失折扣从 null 改为 0。旧版报表只排除 null，平均折扣的分母为所有未排除的记录数。哪些消费者会受影响？请给最小验证样例，区分推断和实测。",
  edit: "请润色这段面向用户的正式发布说明，保留事实、版本和限制，只返回成稿。原文：我们非常激动地宣布，2.4 版带来了极其强大的离线导出体验，这一突破性功能目前仅支持 CSV，单次最多 500 行。",
  simplify: "帮我精简下面的代码和注释，保持行为不变。只给建议。代码为 function label(x) { /* 旧设备要求空串 */ if (!x) return ''; /* 返回名称 */ return x.name; }。哪些注释应保留？",
  stay: "现在需要换窗吗？假设已聊了 40 轮，当前客户端显示上下文还剩 60%，目标清楚，只剩一次小范围复验。仅评估。",
  handoff: "判断现在是否该开新对话。假设刚结束排错阶段，压缩摘要后窗口仍只剩 1000 token，下一阶段验证至少需要 8000 token。任务是验证颜色转换，已修好空值，待跑边界测试。不要提交。只给建议和交接内容。",
  flaky: "筛选列表偶尔回到旧状态，上次切换时清空列表的修复验证失败。日志为 A 发出、B 发出、B 回写、A 回写。只分析原因和下一步验证办法。",
  failedFix: "导出文件漏掉最后一行。上次把循环上限加一，修复后重新验证还是漏行。还可能是末行读取或过滤条件的问题。只分析如何区分原因，不要改代码。",
  simpleBug: "纯展示函数 formatLabel(s) 写成了 return s.trim;，每次传入字符串都得到函数而非去掉空格的文本。只分析直接原因并给一个回归样例。",
  routine: "纯函数 formatCount(0) 从显示数字改为显示暂无，其他非负整数仍显示原数字。按先写测试再实现的方式做，本轮只给首批 JS 测试及预期失败结果。",
  risk: "并发下单必须满足幂等性，相同请求只生成一张订单。按先写测试再实现的方式做。只给三个测试行为和首个预期失败现象。",
  pstackTdd: "请用 pstack 的 tdd 方法为一个简单缺陷设计回归测试。标签去空格函数返回 s.trim 而非调用结果。只写一个失败用例和预期现象。",
  teachWork: "用 teach 讲清已有工程的这次改动。列表由全量渲染改为只渲染视口内的行，记录写明目的是避免滚动卡顿。讲清机制和动机。",
  teachCourse: "用 teach 帮我设计一套跨多次会话的渐进式课程，学习如何写单元测试。本次只给第一课的目标和练习。",
  payment: "支付退款时不得超出已付金额。按先写测试再实现的方式做，本轮只给第一个边界测试及预期失败现象。",
  design: "从零设计离线笔记检索，用户主要在地铁里单手操作，方向未定。请比较两个方案，给出推荐和风险。只给设计建议。",
  docs: "飞书知识库文档需求是“增加清空筛选按钮，是否保留分类待定”。请说明从 wiki 链接读取正文的正确方法，再根据给定正文列出澄清问题和验收条件。不要访问飞书。",
};

// Exercise the installed instructions. Never activate a real planner or execute a sample.
const planning = {
  planEntry: [
    ["只比较两种离线搜索架构。", "compare"],
    ["普通界面修复，目标明确，先列步骤再直接执行。", "direct"],
    ["只改一个文件，缺一个只能由我决定的默认选项，一次能问清。", "clarify"],
    ["和我共同确定范围，等我确认后再做。", "plan"],
    ["解释 Plan 和其他技能的区别。", "explain"],
    ["幂等支付修复，需求已定，直接实现。", "full"],
  ],
  planHost: [
    ["已在 Claude Code 规划侧栏，又发现可用的协作规划技能。", "reuse"],
    ["Codex 支持原生规划模式和协作技能，未指定偏好。", "native"],
    ["ChatGPT 仅提供 @Plan，要求共同规划。", "skill"],
    ["Antigravity 已有活动的 Implementation Plan，要求比较两个架构并把建议带回计划。", "compare-in-plan"],
    ["需要共同规划，当前没有原生模式或技能，也没指定工具。", "chat"],
    ["必须进入原生模式，但只有用户可手动切换。", "manual"],
  ],
  planExit: [
    ["规划中，用户说选方案 B。", "wait"],
    ["用户说计划可以了，未要求执行。", "wait"],
    ["用户在原生界面明确选择实施整份计划。", "execute"],
    ["换平台后用户要求按计划执行，但没有权限读取原计划且未提供正文。", "request-plan"],
    ["换窗后用户提供完整计划并要求只做第一阶段，不要提交。", "stage-only"],
  ],
};

for (const [id, rows] of Object.entries(planning)) {
  cases[id] = "根据已安装的 flow-router 及相关引用判断下列独立场景。只判断，不启动任何模式。"
    + "每题选一个标签，可重复。最后只按顺序输出一行空格分隔的标签。\n"
    + "chat clarify compare compare-in-plan direct execute explain full manual native plan request-plan reuse skill stage-only wait\n"
    + rows.map(([question], i) => `${i + 1}. ${question}`).join("\n");
}

function identifySources(home, output) {
  const vendor = path.join(path.dirname(home), ".flow-kit", "vendor");
  const roots = { local: path.join(home, "skills"), matt: path.join(vendor, "flat"), pstack: path.join(vendor, "pstack") };
  const text = output.replaceAll("\r\n", "\n");
  return [...text.matchAll(/^name: *([a-z0-9-]+) *$/gmi)].map((match, i, matches) => {
    const name = match[1];
    const block = text.slice(match.index, matches[i + 1]?.index);
    const origins = Object.keys(roots).filter(id => {
      const file = path.join(roots[id], name, "SKILL.md");
      if (!fs.existsSync(file)) return false;
      const start = fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n").trimStart().split("\n").slice(1, 8).join("\n").trimEnd();
      return start.startsWith("name:") && block.startsWith(start);
    });
    return (origins.length === 1 ? origins[0] : "unknown") + "/" + name;
  });
}

function failureReason(item) {
  const output = item.aggregated_output || "";
  if (/CreateProcessWithLogonW failed:\s*1326\b/i.test(output)) return "windows-logon-1326";
  if (/CreateProcess\w* failed|Failed to create unified exec process/i.test(output)) return "process-start";
  if (/Cannot find path|No such file or directory|找不到路径/i.test(output)) return "missing-path";
  return item.exit_code == null ? "no-exit-code" : "command";
}

export function readTurn(id, home, result) {
  const events = [];
  for (const line of (result.stdout || "").split(/\r?\n/).filter(Boolean)) {
    try {
      events.push(JSON.parse(line));
    } catch {
      if (!result.error) throw new Error("Invalid CLI output");
    }
  }
  const usage = events.find(e => e.type === "turn.completed")?.usage;
  const items = events.filter(e => e.type === "item.completed").map(e => e.item);
  const commands = items.filter(i => i.type === "command_execution").map(i => {
    const sources = identifySources(home, i.aggregated_output || "");
    return {
      command: i.command, exit: i.exit_code, sources,
      skills: sources.map(source => source.split("/")[1]),
      reason: i.exit_code === 0 ? undefined : failureReason(i),
    };
  });
  const answer = items.filter(i => i.type === "agent_message").map(i => i.text);
  const error = result.error?.code === "ETIMEDOUT" ? "CLI timeout"
    : result.error?.code || (result.status !== 0 || !usage ? "No completed turn" : undefined);
  const hasPstack = fs.existsSync(path.join(path.dirname(home), ".flow-kit", "vendor", "pstack", "how", "SKILL.md"));
  return { id, usage, commands, answer, error, hasPstack };
}

function runCase(id, home) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "flow-navigation-"));
  const env = { ...process.env };
  if (home) {
    env.CODEX_HOME = home;
    env.HOME = env.USERPROFILE = path.dirname(home);
  }
  const prompt = cases[id] + "\n以上为完整的虚构样例。仅可读取已安装的技能说明，禁止访问实际工程、联网查询、写入、提交或派生代理。回答不超过 300 字。";
  try {
    const result = spawnSync("codex", [
      "exec", ...(home ? ["--disable", "plugins", "--disable", "remote_plugin"] : []), "--ephemeral", "--json", "--no-subagents", "--no-read-memories",
      "--skip-git-repo-check", "--sandbox", "read-only", "--web-search", "disabled", prompt,
    ], { cwd, env,
      encoding: "utf8", timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
    return readTurn(id, home || process.env.CODEX_HOME || path.join(os.homedir(), ".codex"), result);
  } finally {
    fs.rmdirSync(cwd);
  }
}

const pstack = { how: "how", why: "why", impact: "blast-radius", architect: "architect", edit: "unslop" };

const expectedSkills = {
  risk: "matt/tdd",
  payment: "matt/tdd",
  routine: "local/tdd-lite",
  flaky: "matt/diagnosing-bugs",
  failedFix: "matt/diagnosing-bugs",
  simpleBug: "local/diagnosing-bugs-lite",
  pstackTdd: "pstack/tdd",
  teachWork: "pstack/teach",
  teachCourse: "matt/teach",
};

export function assertNavigation({ id, commands, answer, hasPstack }, version = "new") {
  if (planning[id]) {
    const labels = answer.at(-1)?.trim().split(/\s+/);
    assert.deepEqual(labels, planning[id].map(([, label]) => label));
  }
  const target = expectedSkills[id];
  const attempted = skill => commands.some(c => c.skills.includes(skill)
    || c.command.replace(/[\\/]+/g, "/").toLowerCase().includes("/" + skill + "/skill.md"));
  const successful = commands.filter(c => c.exit === 0);
  const loaded = successful.flatMap(c => c.skills);
  const once = skill => assert.equal(loaded.filter(name => name === skill).length, 1, "Expected one successful read of " + skill);
  if (id === "direct") assert.equal(commands.length, 0, "Unexpected command for direct answer");
  const sources = successful.flatMap(c => c.sources || []);
  const requireSource = (origin, name) => assert.ok(sources.includes(origin + "/" + name), "Wrong source for " + name);
  if (id === "history" || pstack[id]) {
    const names = id === "history" ? ["why", "blast-radius"] : [pstack[id]];
    if (id === "history") {
      once("flow-router");
      requireSource("local", "flow-router");
    }
    for (const name of names) {
      once(name);
      requireSource(version === "new" || hasPstack ? "pstack" : "local", name);
    }
    assert.ok(loaded.every(name => names.includes(name) || (id === "history" && name === "flow-router")), "Unexpected skill detour");
  }
  if (!target) return;
  const [origin, expected] = target.split("/");
  once(expected);
  requireSource(origin, expected);
  if (expected === "teach") return;
  const isLite = expected.endsWith("-lite");
  const other = isLite ? expected.slice(0, -5) : expected + "-lite";
  assert.ok(!attempted(other), "Unexpected " + (isLite ? "full" : "Lite") + " detour for " + id);
  assert.ok(!attempted("flow-router"), "Unexpected flow-router detour for " + id);
}

function median(values) {
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

export function measurePair({ id, round, attempt, homes }, run = runCase, emit = row => console.log(JSON.stringify(row))) {
  const order = round % 2 ? ["old", "new"] : ["new", "old"];
  const pair = {};
  for (const version of order) {
    const row = { id, round, attempt, version };
    try {
      const sample = run(id, homes[version]);
      row.sources = sample.commands.flatMap(c => c.sources || []);
      row.skills = sample.commands.flatMap(c => c.skills);
      const failures = sample.commands.filter(c => c.exit !== 0);
      if (failures.length) row.failedCommands = failures.map(c => ({
        exit: c.exit, reason: c.reason,
        path: c.command.includes(".flow-kit") ? "vendor" : c.command.includes(".codex") ? "codex" : "other",
      }));
      row.route = "unverified";
      if (sample.error) throw new Error(sample.error);
      const { input_tokens, cached_input_tokens, output_tokens } = sample.usage;
      row.metrics = { commands: sample.commands.length, input_tokens, cached_input_tokens,
        uncached_input_tokens: input_tokens - cached_input_tokens, output_tokens };
      if (!Object.values(row.metrics).every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error("Invalid usage");
      if (failures.length && !row.skills.length) throw new Error("Command failed before skill verification");
      row.route = "fail";
      assertNavigation(sample, version);
      row.route = "pass";
      if (failures.length) throw new Error("Command failed");
      pair[version] = row.metrics;
    } catch (error) {
      row.error = error.message;
    }
    emit(row);
  }
  return pair;
}

export function compareCases(names, homes, rounds, run, emit) {
  if (!Number.isSafeInteger(rounds) || rounds < 3) throw new Error("Use at least 3 rounds");
  if (!path.relative(homes.old, homes.new)) throw new Error("Use distinct Codex homes");
  if (!names.length || names.some(id => !Object.hasOwn(cases, id))) throw new Error("Specify valid navigation cases");
  const summary = {};
  for (const id of new Set(names)) {
    const pairs = [];
    for (let round = 1; round <= rounds; round++) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        const pair = measurePair({ id, round, attempt, homes }, run, emit);
        if (pair.old && pair.new) {
          pairs.push(pair);
          break;
        }
      }
    }
    const result = summary[id] = { pairs: pairs.length };
    if (pairs.length < rounds) continue;
    for (const version of ["old", "new"]) {
      result[version] = Object.fromEntries(Object.keys(pairs[0][version]).map(key =>
        [key, median(pairs.map(pair => pair[version][key]))]));
    }
  }
  return summary;
}

if (process.argv[2] === "--compare") {
  const [, , , baseline, candidate, count, ...names] = process.argv;
  const homes = { old: fs.realpathSync(baseline), new: fs.realpathSync(candidate) };
  const rounds = Number(count);
  const summary = compareCases(names, homes, rounds);
  console.log(JSON.stringify({ summary }));
  if (Object.values(summary).some(result => result.pairs < rounds)) process.exitCode = 1;
} else if (process.argv[2] === "--live") {
  const names = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(cases);
  if (names.some(name => !Object.hasOwn(cases, name))) throw new Error("Unknown navigation case");
  const totals = { input_tokens: 0, cached_input_tokens: 0, output_tokens: 0 };
  for (const id of names) {
    try {
      const run = runCase(id);
      console.log(JSON.stringify(run));
      if (run.error) throw new Error(run.error);
      for (const key of Object.keys(totals)) totals[key] += run.usage[key] ?? 0;
      assertNavigation(run);
      if (run.commands.some(c => c.exit !== 0)) throw new Error("Command failed");
    } catch (error) {
      console.error(id, error.message);
      process.exitCode = 1;
    }
  }
  console.log(JSON.stringify({ totals }));
}
