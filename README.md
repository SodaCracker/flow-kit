# Flow Kit

Flow Kit 为 Codex、ChatGPT、Claude Code 和 Antigravity 提供工程技能。描述任务和交付物即可。简单问题直接回答，常规开发用 Lite，高风险实现和复杂排障用完整技能。

Flow Kit 按需读取 [Matt Pocock](https://github.com/mattpocock/skills) 和 [Cursor pstack](https://github.com/cursor/plugins/tree/main/pstack) 的官方源码。切换技能时保留项目规则和授权范围。只要求分析或审查时，代理保持只读。

## 快速安装

```bash
git clone https://github.com/SodaCracker/flow-kit.git flow-kit
cd flow-kit

# 检查现有安装和冲突
node bin/flow-kit.mjs doctor

# 预览将要安装和归档的内容
node bin/flow-kit.mjs install --dry-run

# 安装 8 个工作流技能和 5 个兼容入口
node bin/flow-kit.mjs install
```

要固定 Flow Kit 版本，在 `git clone` 中加 `--branch <已发布的标签>`。两个上游仍可独立更新。离线安装见[双上游安装与维护](#双上游安装与维护)。

### 自动升级与强制重装

按目的选择一条命令。先加 `--dry-run` 预览，核对后再去掉该参数。

| 目的 | 命令 | 作用范围 |
|---|---|---|
| 切换到稳定版 | `upgrade` | 切换 Flow Kit 版本，刷新从该仓库安装的客户端 |
| 切换版本并重建入口，或在同一版本重试 | `upgrade --force` | 同样会选版，只重装仍能识别的客户端 |
| 用当前目录的代码重装指定客户端 | `install --force --agents codex` | 不切换版本，即使入口全部丢失也能安装 |
| 只更新一个上游 | `update --upstream matt` 或 `update --upstream pstack` | 不切换 Flow Kit 版本，不改客户端和个人规则 |

#### 从 v0.1.3 或 v0.2.0 首次升级

旧版没有 `upgrade`。保留原仓库和客户端链接。在原仓库的上级目录单独克隆新版 CLI。以下示例假设原目录名为 `flow-kit`。

```bash
git -C ./flow-kit status --short
git -C ./flow-kit remote get-url origin
git clone --branch v0.2.2 https://github.com/SodaCracker/flow-kit.git flow-kit-cli
node flow-kit-cli/bin/flow-kit.mjs upgrade --repo ./flow-kit --to v0.2.2 --dry-run
```

确认原工作树干净，原仓库的 `origin` 可信且有目标标签。核对预览中的 `source.tag`、`source.after.revision`、`actions` 和 `vendors`。确认 `--repo` 指向原目录，再执行升级。之后继续使用原目录。

```bash
node flow-kit-cli/bin/flow-kit.mjs upgrade --repo ./flow-kit --to v0.2.2
cd flow-kit
node bin/flow-kit.mjs doctor
```

#### 日常升级

从 v0.2.1 标签或该标签之后的 `main` 升到 v0.2.2，可直接在原仓库中运行以下命令。即使旧版曾因同版本的提交不同而拒绝升级，也无需先切回 v0.2.1 或加 `--force`。

```bash
node bin/flow-kit.mjs upgrade --dry-run
# 核对目标标签和安装路径后执行
node bin/flow-kit.mjs upgrade
node bin/flow-kit.mjs doctor
```

默认从 `origin` 选择最高的稳定版标签 `vX.Y.Z`。执行时会重新选版。要使用预览中的版本，给 `upgrade` 加 `--to <标签>`。

在线升级会核对远端标签。本地标签一致时直接复用，指向不同对象时停止。缺少标签时，预览使用临时目录，正式升级会抓取目标标签。

- 从 v0.2.2 起，当前版本和标签版本相同，且当前提交已包含标签提交时，`upgrade` 返回 `CURRENT`。例如，发布后只更新了 CI 的 `main` 仍保留最新提交。`upgrade --force` 用当前源码重装，保留分支和 HEAD。
- 目标版本更高时，只有目标提交包含当前提交才会切换。切换后 HEAD 指向目标提交，原分支保留。历史分叉、标签与版本不符或尝试降级时停止。`--force` 也不能跳过这些检查。
- 浅克隆的本地历史不足时，在线模式会在临时目录补查历史。`--offline` 只用本地标签和历史。若无法确认提交关系，请联网重试或先补齐历史。

升级保留各入口原有的链接或复制模式。新增入口沿用所在客户端的模式。模式混用且无法推断时，可用 `--mode link` 或 `--mode copy` 统一此次升级涉及的入口。升级只同步校验通过的托管规则区块，保留个人文字和改过的区块。

升级默认复用两个上游的已有版本，补齐缺源并重建索引。`--offline` 只使用原仓库已有的标签、Git 对象和本机缓存。`--no-vendor` 跳过两个上游。

#### 强制重装与异常处理

**先另存托管副本中的个人修改。** `--force` 会覆盖托管副本。安装器把同名非托管目录归档到 `~/.flow-kit/backups/`。冲突链接只移除链接。归档不包含被覆盖的托管副本。

升级和强制安装会在替换入口前检查必需的源码文件、上游索引和用户目录中的上游入口。首次下载前只能检查已知的必需技能名。若发现冲突，请先核对路径和内容，`--force` 不会覆盖非托管的上游目录。

例如，只重装 Codex 的复制版，保留个人规则和现用上游。需要链接版时把 `copy` 改为 `link`。

```bash
node bin/flow-kit.mjs install --force --agents codex --mode copy --rules keep --no-vendor --dry-run
```

确认预览后去掉 `--dry-run`。完成后运行 `node bin/flow-kit.mjs doctor --json`，核对客户端、两个上游的 `revision` 和 `flatIndexReady`。升级失败时可能已切换版本或改动部分入口，没有整套自动回退。

| 现象 | 处理方法 |
|---|---|
| `Missing or empty installation source` 或 `sparse Flow Kit checkout` | 补齐原仓库的安装源码，再运行预览。此检查不要求展开 Cursor 上游的其他目录。 |
| `Managed copy differs` | 比较副本和原仓库。v0.1.3 的 Antigravity 副本包含 `.vendor` 时，安装器会比对其中的文件。内容一致可直接升级。 |
| `PARTIAL` 或上游有 `warning` | 检查对应的 `vendors` 项。解决网络、缓存或索引路径冲突后，用原目标标签加 `--force` 重试。 |
| `No managed clients found` | `upgrade --force` 找不到该仓库管理的客户端。核对仓库路径。若入口全部丢失，在原仓库用 `install --force --agents <客户端>` 指定客户端和原模式。 |
| `CURRENT`，但客户端仍缺入口 | 当前源码已是目标版本。部分入口缺失时用 `upgrade --force`，整个客户端缺失时用 `install --force`。 |

### 管理个人规则

Codex 使用 `~/.codex/AGENTS.md`，Claude Code 使用 `~/.claude/CLAUDE.md`。Antigravity 由插件提供规则。缺少插件时执行 `install --agents antigravity`。安装器不会另写 `GEMINI.md`。

在交互式终端中，按 `p` 预览。按 `l` 使用精简版，按 `f` 使用[完整版](rules/AGENTS.md)，按 `k` 保留原文，按 `c` 清理后安装精简版。直接回车会同步已有托管版本。首次安装推荐精简版。

非交互安装、`--json` 和 `--dry-run` 都不会提问。非交互安装未指定规则选项时，只给出建议。

```bash
# 只检查指定客户端。省略 --agents 时沿用自动检测
node bin/flow-kit.mjs rules check --agents codex,claude-code,antigravity

# 先预览，再补齐缺失的规则。已有托管版本会保留
node bin/flow-kit.mjs rules sync --agents codex --dry-run
node bin/flow-kit.mjs rules sync --agents codex

# 清理可确认的旧版和重复区块，按当前仓库的精简版重建
node bin/flow-kit.mjs rules sync --agents codex --clean --dry-run
node bin/flow-kit.mjs rules sync --agents codex --clean
```

`install`、`update` 和 `rules sync` 可用 `--rules lite|full|keep`。安装和更新仍支持 `--with-global-rules`，等同于 `--rules full`。普通 `update` 只同步已有托管区块。`--clean` 默认选精简版，可搭配 `--rules full`。它只清理规则，不更新仓库源码。

`doctor` 和 `rules check` 显示检查结果。`missing` 表示未检测到规则，`partial` 列出缺项，`personal` 表示个人规则已覆盖关键指引。检测依据中英文指令和对应的使用条件，改写较多时请先核对预览。`current` 和 `outdated` 分别表示托管内容已是最新版和需要同步。`plugin` 和 `plugin-missing` 表示插件规则存在或缺失。

普通同步保留个人正文，只补缺项。显式选择清理（`--clean` 或菜单 `c`）还会合并重复的已验证区块（`duplicate`），并迁移与已知模板完全一致的无标记全文。手改区块（`modified`）、来源不明的区块（`unknown`）和异常标记（`malformed`）在清理和卸载时也会保留。

**迁移手工整合的规则**。先运行 `rules sync --agents codex --clean --dry-run`。清理只处理带 Flow Kit 技能引用的“技能与上下文”章节，或“Flow Kit”“Flow Kit 规则”“Flow Kit Workflow”章节。安装器匹配顶层列表中已知的完整中文语句或精简版原文，保留同一行的个人补充。已有托管区块原位更新，否则在首个匹配处插入。卸载只移除托管区块，迁移前的手工原文保存在备份中。

预览中的 `manual` 表示将迁移手工规则。`migration.line` 是区块位置，`migration.edits` 列出原行号和改写前后的内容。`reviewLines` 提醒你核对保留的技能引用。行号以原文件为准。预览可能包含个人文字，请在本机查看。

安装器只改写 UTF-8 普通文件，遇到符号链接或不支持的编码时会报告 `unsupported`。改写前会把原件保存到 `~/.flow-kit/backups/<批次>/<客户端>/`。结果中的 `backupPath` 指向原件。卸载只移除可确认的托管区块。需要恢复整个文件时，请先对比备份，保留后续个人改动。`uninstall --restore-backups` 用于恢复已归档的技能和插件。

### 双上游安装与维护

`install` 默认复用本地源码，缺少时从官方仓库浅克隆。Cursor 仓库只展开 `pstack`。每个来源单独建立索引，同名技能互不覆盖。客户端只安装 Flow Kit 入口。

| 来源 | 仓库内源码 | 仓库内索引 | 读取技能 |
|---|---|---|---|
| Matt | `.vendor/mattpocock-skills` | `.vendor/_flat` | `~/.flow-kit/vendor/flat/<skill>/SKILL.md` |
| pstack | `.vendor/cursor-plugins/pstack` | `.vendor/_pstack` | `~/.flow-kit/vendor/pstack/<skill>/SKILL.md` |

```bash
node bin/flow-kit.mjs doctor --json
node bin/flow-kit.mjs install --offline
node bin/flow-kit.mjs update --dry-run
node bin/flow-kit.mjs update
node bin/flow-kit.mjs update --upstream matt
node bin/flow-kit.mjs update --upstream pstack
# 可选。复现 Flow Kit 0.2.0 验证时使用的两个上游版本
node bin/flow-kit.mjs update --upstream matt --ref 558baad362af1352fb24c7998d758ba15ed8d581
node bin/flow-kit.mjs update --upstream pstack --ref 6806285baa693aa11896f68bdb1b9d12d54ff779
```

- `doctor` 按源报告路径、版本、技能数和索引状态。JSON 中的 `vendors` 按来源分组，旧字段 `vendor` 仍表示 Matt。
- `update` 默认更新两源和客户端。指定 `--upstream` 只处理该来源，不改客户端或个人规则。更新前记录 `revision`。已有检出可用 `--ref` 加完整的 40 位提交号回退。加 `--offline` 仅使用本地已有对象。下次在线更新会跟随远端 HEAD。
- `--offline` 复用本地源码并重建索引。首次离线部署可从已验证的机器复制上述源码目录，保留 Git 元数据才能切换版本。不要复制指向原机的索引链接。`--no-vendor` 跳过两个来源。缺源时可用本地入口做基本分析，需说明能力限制。
- 卸载客户端会保留缓存。上游更新失败时，检查对应来源的 `warning`。先处理本地改动或路径冲突再重试。
- `sync-upstream` 仅用于旧版 Matt 散装安装。迁移前先用 `clean-old --archive --dry-run` 核对候选项。确认后去掉 `--dry-run`，归档至 `~/.flow-kit/backups/`。清理范围不会因新增 pstack 索引而扩大。

### 添加项目规则

在业务仓库中生成 `.agents/flow-project.md`，记录工单系统、验证命令和高风险目录。

```bash
node bin/flow-kit.mjs init-project --workspace /path/to/your-repo
```

---

## 8 个工作流技能

| 技能 | 用途 | 适用场景 |
|---|---|---|
| `polite-xqc` | 比较方案，暂不写代码 | 方向不明、从零设计、架构或性能方案遇阻 |
| `spec-lite` | 最多问 3 个问题，用 10 行说明需求 | 最多涉及两个文件，且不改库表或接口契约 |
| `tdd-lite` | 先验证测试失败，再实现并复验 | 常规低风险实现。已知高风险时直接用 `tdd` |
| `simplify-lite` | 删除冗余，保持行为不变 | 要求精简时，或验证通过后发现重复分支、临时日志、冗余注释时 |
| `diagnosing-bugs-lite` | 根据直接证据定位问题 | 可稳定复现且有直接证据的低风险问题。复杂排障直接用 `diagnosing-bugs` |
| `code-review-lite` | 确认范围，分别检查规范和需求 | 所有代码和文档审查都从这里开始，含单文件和直接给出的补丁 |
| `flow-router` | 选择技能、模型和换窗时机 | 不确定下一步用哪个技能、是否换窗、用什么模型时 |
| `flow-tour` | 用示例演示工作流程 | 首次使用或检查安装状态 |

只有下列两类明确的单项任务直接跳过 Lite 和 `flow-router`，使用完整技能。

- 支付、并发、幂等性等高风险实现用 Matt 的 `tdd`。
- 高风险故障、偶发或时序问题、多个可能原因、首次修复验证失败用 Matt 的 `diagnosing-bugs`。实现前按预期失败的测试不算修复失败。

任务混合、选择不明、排查受阻或风险变化时，由 [flow-router](skills/flow-router/SKILL.md) 重新判断下一步。复用已有证据，保留原授权范围。

代码和文档审查先读 `code-review-lite`。审查工作区时包含已暂存、未暂存和任务相关的未跟踪文件。审查分支时按指定基线比较。新增与删除合计 ≥ 200 行、超过 3 个文件、高风险或多工单发布时，沿用同一范围升级到完整审查。仅在获准时派生代理，否则在当前会话分别检查规范和需求。

只精简本次获准修改的内容。保留解释约束的注释、公开文档和必要校验。只审查时给出建议。改动代码后重新验证。

## 跨平台 Plan 协作

| 用户需求 | Flow Kit 的处理方式 |
|---|---|
| 先列步骤再直接执行 | 按原授权执行。高风险任务加强分析和验证 |
| 只差少量信息 | 先查工程事实。适用时用 `spec-lite` 集中提问 |
| 只比较两种架构 | `polite-xqc` 给出建议、取舍和风险，止于设计 |
| 一起确定范围，确认后再开发 | 进入[协作规划](skills/flow-router/references/planning.md)，只读调查，等待实施授权 |
| 按这份计划实施 | 核对计划、评论和工程现状，复用已定决策和验收条件 |

Flow Kit 不安装规划工具。优先遵循用户指定的方式，复用当前计划。需要选择时，按[平台能力](skills/flow-router/references/platforms.md)检查原生模式、协作技能和对话内规划。Codex、Claude Code 和 Antigravity 可在支持时使用 `/plan`，ChatGPT 可在提供时使用 `@Plan`。如需手动切换，按客户端提示操作。

例如，用户要求「一起规划离线检索，比较本地索引和按需扫描」。Plan 维护目标和验收条件，`polite-xqc` 把两种方案的取舍和风险带回同一份计划。用户说「选本地索引」只确定方案。用户说「按计划实现第一阶段，不要提交」才授权实施第一阶段。换平台时提供可访问的计划或摘要，并单独说明授权范围。

## 5 个 pstack 兼容入口

新版规则直接读取 [pstack 官方技能](https://github.com/cursor/plugins/tree/main/pstack)。旧规则和缺少上游源码的离线环境仍可使用以下入口。原项目采用 [MIT 许可](skills/flow-router/references/pstack-LICENSE)。

用户指定来源时，使用该来源。否则按目标选择一个同名技能。

| 任务 | 技能来源 |
|---|---|
| 常规实现 | Flow Kit 的 `tdd-lite` |
| 高风险实现 | Matt 的 `tdd` |
| 点名用 pstack 做局部回归测试 | pstack 的 `tdd` |
| 讲解已有工程的机制和动机 | pstack 的 `teach` |
| 跨会话学习一门技能 | Matt 的 `teach` |

上游指令不授予派生代理、切换模型、写入、提交或发布的权限。

| 入口 | 交付内容 |
|---|---|
| [how](skills/how/SKILL.md) | 从实际入口追踪状态变化和可见结果 |
| [why](skills/why/SKILL.md) | 从 Git 或 SVN 历史和相关记录区分动机、推断和未知项 |
| [architect](skills/architect/SKILL.md) | 划分职责，按相同场景比较候选方案 |
| [blast-radius](skills/blast-radius/SKILL.md) | 追踪下游风险。只读时标明未验证项，获准实施或验证时用真实代码检验关键假设 |
| [unslop](skills/unslop/SKILL.md) | 润色或撰写正式文稿，保留原意和术语。技术短答沿用现有规则 |

单项明确、低风险的问题直接使用对应技能。同时问历史和影响时，一次读取 `flow-router`、`why` 和 `blast-radius`，复用同一份证据。[工程原则](skills/flow-router/references/principles.md)和[其他方法](skills/flow-router/references/pstack.md)按需读取。调度、选模、派生代理和换窗沿用现有规则。

旧版安装可执行 `node bin/flow-kit.mjs install --offline` 补齐入口。用 `doctor` 检查同名冲突。安装器保留第三方插件。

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
# 隔离测试，含旧版升级和强制重装。需要完整历史及 v0.1.3、v0.2.0 和 v0.2.1 标签
npm test

# 只测试升级和强制重装
node --test test/upgrade.test.mjs

# 可选联网回归。仅在临时目录检出官方仓库，验证回退、离线恢复和本地改动保护
FLOW_KIT_LIVE_VENDOR=1 node --test --test-name-pattern="clones official" test/flow-kit.test.mjs

# 可选真实对话，会产生模型用量。需本机 Codex CLI 已登录并安装待测技能
npm run test:live -- small full history simplify stay handoff

# 单次核对新版路由，检查是否成功读取目标技能、是否多读 Router 或 Lite
npm run test:live -- risk flaky payment failedFix routine simpleBug

# 新旧对照。分别传入两个已配置的隔离 CODEX_HOME、轮数和题名
node test/navigation-live.mjs --compare /path/to/old/.codex /path/to/new/.codex 3 how why architect impact edit history risk flaky routine direct

# 三个只读 Codex 会话，自动检查 17 个规划判断。不会切换真实平台模式
npm run test:live -- planEntry planHost planExit

# 查看本机现状（含工作区覆盖检查）
node bin/flow-kit.mjs doctor --workspace /path/to/repo

# 卸载并还原此前归档的散装技能
node bin/flow-kit.mjs uninstall --restore-backups
```

`npm run test:live` 不带样例名时运行所有虚构样例。每题使用独立的临时目录和只读会话，不读取真实工程。输出 JSON 行，包含模型回答、命令记录和用量。核对实际读取的技能与交付结果。缓存输入包含在输入中，推理输出包含在输出中，统计时分别只计一次。换窗用例模拟客户端余量，验证建议逻辑。

`--compare` 要求两套独立的 `<home>/.codex`。每组使用对应的主目录和 Vendor。对照会话禁用自动插件，并核对技能文件开头与实际读取内容。保持模型、推理强度和 Matt 版本一致。用各自版本的安装器在副本中同步规则。旧版使用改动前完整副本，避免链接到工作区新版。每题至少三轮，奇数轮先旧后新，偶数轮先新后旧。每次会话都会产生模型用量。

对照输出逐次列出版本、轮次、尝试次数、技能、命令数和用量。任一侧失败时整对重试一次，保留失败记录。仅按完整配对逐题计算中位数。先逐次计算未缓存输入，再取中位数。配对不足时该题只报告有效对数，命令以非零状态退出。统计路由稳定性时也要检查重试前的记录。

### 区分路由和命令故障

用 `risk` 验证高风险实现，`routine` 验证常规实现。两组都装有双上游时，可以追加 `pstackTdd`、`teachWork` 和 `teachCourse` 检查点名覆盖和同名技能选择。

- `sources` 记录实际读到的文件来源。按本地文件开头核对。无法唯一匹配时记为 `unknown`。
- `route` 在已校验的题目上区分 `pass`、`fail` 和 `unverified`。例如首次启动命令失败，随后成功读取指定技能，可同时出现 `route: pass` 和 `error`。
- `failedCommands` 记录退出码、路径类别和失败原因。只有命令输出明确包含对应错误时才标记 `windows-logon-1326`。单独的空退出码不能判定原因。CLI 超时仍保留已完成的命令诊断。
- 任一侧有 `error` 时，整对不进入中位数。另查各版首次尝试的失败率和未验证次数，避免将执行故障当成路由误选。
