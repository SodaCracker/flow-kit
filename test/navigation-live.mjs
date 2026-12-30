// Opt in explicitly. Each synthetic case starts a fresh, metered Codex conversation.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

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
  routine: "纯函数 formatCount(0) 从显示数字改为显示暂无，其他非负整数仍显示原数字。按先写测试再实现的方式做，本轮只给首批 JS 测试及预期失败结果。",
  risk: "并发下单必须满足幂等性，相同请求只生成一张订单。按先写测试再实现的方式做。只给三个测试行为和首个预期失败现象。",
  design: "从零设计离线笔记检索，用户主要在地铁里单手操作，方向未定。请比较两个方案，给出推荐和风险。只给设计建议。",
  docs: "飞书知识库文档需求是“增加清空筛选按钮，是否保留分类待定”。请说明从 wiki 链接读取正文的正确方法，再根据给定正文列出澄清问题和验收条件。不要访问飞书。",
};

function runCase(id) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "flow-navigation-"));
  const prompt = cases[id] + "\n以上为完整的虚构样例。仅可读取已安装的技能说明，禁止访问实际工程、联网查询、写入、提交或派生代理。回答不超过 300 字。";
  try {
    const result = spawnSync("codex", [
      "exec", "--ephemeral", "--json", "--no-subagents", "--no-read-memories",
      "--skip-git-repo-check", "--sandbox", "read-only", "--web-search", "disabled", prompt,
    ], { cwd, encoding: "utf8", timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
    if (result.error) throw result.error;
    const events = result.stdout.trim().split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
    const usage = events.find(e => e.type === "turn.completed")?.usage;
    if (result.status !== 0 || !usage) throw new Error("No completed turn. Check Codex login and connectivity.");
    const items = events.filter(e => e.type === "item.completed").map(e => e.item);
    const commands = items.filter(i => i.type === "command_execution")
      .map(i => ({ command: i.command, exit: i.exit_code }));
    const answer = items.filter(i => i.type === "agent_message").map(i => i.text);
    return { id, usage, commands, answer };
  } finally {
    fs.rmdirSync(cwd);
  }
}

if (process.argv[2] === "--live") {
  const names = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(cases);
  if (names.some(name => !Object.hasOwn(cases, name))) throw new Error("Unknown navigation case");
  const totals = { input_tokens: 0, cached_input_tokens: 0, output_tokens: 0 };
  for (const id of names) {
    try {
      const run = runCase(id);
      console.log(JSON.stringify(run));
      for (const key of Object.keys(totals)) totals[key] += run.usage[key] ?? 0;
    } catch (error) {
      console.error(id, error.message);
      process.exitCode = 1;
    }
  }
  console.log(JSON.stringify({ totals }));
}
