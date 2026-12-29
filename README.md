# flow-kit

跨客户端（**Antigravity / Codex · ChatGPT / Claude Code**）即插即用的 AI 工程工作流积木包：

- **上游零魔改**：直接配合官方 [`mattpocock/skills`](https://github.com/mattpocock/skills)（一键升级），不维护 Fork。
- **任务导航**。直接描述目标和交付物。简单任务直接处理，专项任务优先用对应技能。常规工程任务用 Lite。任务复杂、风险升高或排查受阻时，由 [flow-router](skills/flow-router/SKILL.md) 重新判断下一步。
- **授权范围**。只要求分析或审查时保持只读。切换技能不扩大授权。提交、发布和外部写入遵守用户和项目的授权要求。
- **换窗与选模路标卡（`🚦 阶段收口 · 换窗路标`）**：用统一路标解决非 Claude 客户端没有 `/clear` 的痛点，明确给出**是否该新开对话**以及**下一窗该选哪档模型**（`🧠 深度推理档` / `⚡ 主力工程档` / `🪶 极速轻量档`）。
- **脏环境安全接管**：安装前自动体检去重，冲突的旧散装技能自动归档到 `~/.flow-kit/backups/`（绝不删文件，支持 `--restore-backups` 还原）。

---

## 快速上手（多机复用）

```bash
git clone https://github.com/SodaCracker/flow-kit.git flow-kit
cd flow-kit

# 1. 先体检当前机器各客户端（只读）
node bin/flow-kit.mjs doctor

# 2. 预览安装动作（不改动任何文件）
node bin/flow-kit.mjs install --dry-run

# 3. 安装 8 个技能并浅克隆上游。离线安装可加 --offline
node bin/flow-kit.mjs install
```

Codex 和 Claude Code 默认不写全局规则。若全局规则已有导航入口，可保留现有入口。新环境可在安装时加 `--with-global-rules`，写入 [Flow Kit 通用规则](rules/AGENTS.md)。

### 上游 `mattpocock/skills` 二级动力库（零上下文、1 秒升级、老版清理）

`install` 默认把 `mattpocock/skills` 浅克隆到 `.vendor/mattpocock-skills`（已忽略入 `.gitignore`），并自动生成一层零猜测扁平索引到 `~/.flow-kit/vendor/flat/<skill>/SKILL.md`：平时**不占用**任何客户端的一级 `<skills>` 菜单与常驻上下文，只有触发升级时才按固定路径一次命中读取。

```bash
# 1 秒升级上游 .vendor 与本机插件
node bin/flow-kit.mjs update

# 清理各端此前散装的老版 mattpocock 技能（不影响 lark-* 等其他技能）
node bin/flow-kit.mjs clean-old --archive        # 归档备份到 ~/.flow-kit/backups/（可还原）
node bin/flow-kit.mjs clean-old --purge --dry-run # 预览直接永久删除老版
node bin/flow-kit.mjs clean-old --purge           # 直接永久删除老版（可加 --purge-backups 一并清备份）
```

### 项目可选挂载片（Layer 2）

在任意业务仓库根目录挂载项目专属规则（工单系统、校验命令、高危目录），无需修改 `flow-kit` 本身：

```bash
node bin/flow-kit.mjs init-project --workspace /path/to/your-repo
```

---

## 8 个技能速查

| 积木 | 定位 | 何时触发 |
|---|---|---|
| `polite-xqc` | 比较方案，暂不写代码 | 方向不明、从零设计、架构或性能方案遇阻 |
| `spec-lite` | 轻量对齐（≤ 3 题 + 10 行微规格） | ≤ 2 文件、无库表/契约变更的明确需求 |
| `tdd-lite` | 轻量 TDD（1 批红 → 1 批绿） | 标准切片实现（高危路径自动升原版 `tdd`） |
| `simplify-lite` | 局部减负，保持行为不变 | 要求精简时，或验证通过后发现重复分支、临时日志、冗余注释时 |
| `diagnosing-bugs-lite` | 单轮证据排错 | 有直接证据的常规报错。偶发故障、原因未明或首次修复验证失败时用完整诊断 |
| `code-review-lite` | 确认范围，分别检查规范和需求 | 所有代码和文档审查都从这里开始，含单文件和直接给出的补丁 |
| `flow-router` | 路由 GPS + 换窗/选模判定 | 不确定下一步用哪个技能、是否换窗、用什么模型时 |
| `flow-tour` | 新人 3 分钟互动导览 + 只读沙盒带练 | 带新人快速上手整套工作流 |

审查工作区时包含已暂存、未暂存和任务相关的未跟踪文件。审查分支时按指定基线比较。新增与删除合计 ≥ 200 行、超过 3 个文件、高风险或多工单发布时，沿用同一范围升级到完整审查。仅在获准时派生代理，否则在当前会话分别检查规范和需求。

分析工程时，按问题选用 pstack 的 `how`（运行流程）、`why`（历史原因）、`architect`（职责边界）和 `blast-radius`（影响范围）。同时问历史和影响时，两个技能复用同一份证据。

单个明确、低风险的 pstack 问题直接使用对应技能。一次读取已确定需要的说明，条件未满足的引用按需补读。技术短答沿用已有写作规则。正式文稿、润色任务或用户点名时才加载 `unslop`。设计原则按具体决策选用。

减负只处理本次授权范围。保留解释约束的注释、公开文档和必要校验。只审查时给出建议。改动代码后重新验证。

---

## 跨客户端选模与换窗

同一会话默认保留主模型和推理强度。切换技能、进入下一阶段或首次验证失败时，先复用证据并调整分析方法。固定模型有助于保留缓存复用机会，实际命中还取决于客户端和上下文。

- 轻量档用于机械处理，常规档用于日常开发，深度档用于高风险决策和矛盾证据。
- 使用当前客户端实际提供的模型和推理档位。Antigravity 已启用 Orchestrator 时沿用原生分工。仅在任务确需独立执行且已获授权时，为新派生代理选档。
- 阶段结束时判断剩余上下文能否容纳下一步及验证。先精简无关历史。若仍放不下、旧上下文反复误导判断或确需其他模型，在安全暂停点收尾，在最终回复中给出一次可复制的换窗建议并结束本轮。不自动换窗。只有用户明确要求继续，才在原窗恢复任务。仅因上下文不足换窗时保留当前模型和推理强度。
- 累计 token 用量不能代表当前剩余空间。优先使用客户端显示的上下文余量。没有读数时不猜百分比。轮数和文件数不单独触发提醒。

具体规则见 [模型选择与换窗模板](skills/flow-router/references/routing-matrix.md)。

---

## 常用维护命令

```bash
# 本地测试，跳过会在临时仓库提交的第 7 项（Node 24）
node --test --test-skip-pattern="auto-clones nested" test/flow-kit.test.mjs

# 可选真实对话，会产生模型用量。需本机 Codex CLI 已登录并安装待测技能
npm run test:live -- small full history simplify stay handoff

# 运行全部自测。第 7 项会在临时仓库执行两次 git commit
npm test

# 查看本机现状（含工作区覆盖检查）
node bin/flow-kit.mjs doctor --workspace /path/to/repo

# 卸载并还原此前归档的散装技能
node bin/flow-kit.mjs uninstall --restore-backups
```

`npm run test:live` 不带样例名时运行所有虚构样例。每题使用独立的临时目录和只读会话，不读取真实工程。输出 JSON 行，包含模型回答、命令记录和用量。核对实际读取的技能与交付结果。缓存输入包含在输入中，推理输出包含在输出中，统计时分别只计一次。换窗用例模拟客户端余量，验证建议逻辑。
