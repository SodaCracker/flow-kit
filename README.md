# flow-kit

跨客户端（**Antigravity / Codex · ChatGPT / Claude Code**）即插即用的 AI 工程工作流积木包：

- **上游零魔改**：直接配合官方 [`mattpocock/skills`](https://github.com/mattpocock/skills)（一键升级），不维护 Fork。
- **礼貌 xQc + Matt Pocock 两段式**：用 `polite-xqc` 破除局部补丁思维（先拉高目标、对比激进与稳妥方案、自查 3 个致命缺陷、禁止吐代码），再用 `spec-lite` / `grill-me` → `tdd-lite` / `tdd` → `code-review-lite` / `code-review` 稳步落地。
- **轻重自适应路由**：小改动走 `-lite` 单窗快跑；触及跨模块、数据库契约、资金/鉴权/并发或 `>= 200` 行自动升级原版与双盲审。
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

# 3. 执行安装（挂载 7 块积木 + 自动浅克隆 .vendor/mattpocock-skills 二级隐藏动力库；离线可用 --offline 优雅降级）
node bin/flow-kit.mjs install
```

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

## 7 块积木速查

| 积木 | 定位 | 何时触发 |
|---|---|---|
| `polite-xqc` | 发散破局（禁写代码） | 方向不明、0→1 设计、架构/性能死胡同、反复复发 Bug |
| `spec-lite` | 轻量对齐（≤ 3 题 + 10 行微规格） | ≤ 2 文件、无库表/契约变更的明确需求 |
| `tdd-lite` | 轻量 TDD（1 批红 → 1 批绿） | 标准切片实现（高危路径自动升原版 `tdd`） |
| `diagnosing-bugs-lite` | 单轮证据排错 | 常规报错（第 1 轮失败或并发/偶发立刻升原版） |
| `code-review-lite` | 单遍双轴审查（Standards + Spec） | `< 200` 行且非高危（超阈值自动升原版双子代理冷审） |
| `flow-router` | 路由 GPS + 换窗/选模判定 | 不确定下一步用哪个技能、是否换窗、用什么模型时 |
| `flow-tour` | 新人 3 分钟互动导览 + 只读沙盒带练 | 带新人快速上手整套工作流 |

---

## 5 个换窗信号 & 3 档模型矩阵

触发任一信号即输出 `🚦 阶段收口 · 换窗路标` 并建议新开对话：
1. **思维模式切换**：发散 / 规格对齐已落盘，准备进入确定性编码。
2. **垂直切片闭环**：当前工单/切片已通过 Review 并提交，准备切下一张单。
3. **试错方向推翻**：连续 `>= 2` 次假设失败或方案推翻，报错日志已污染上下文。
4. **Smart Zone 预警**：单窗读取超过约 15 个源码文件或往返超过 15 轮。
5. **需要切换模型档位**：单对话不手动中途换模型（会击穿 Prompt Cache 导致全量重算变慢变贵，且把旧噪音带给新模型）；先落盘再开新窗选目标档位（原生 Plan/Execute 自动双模交接或空白上下文子代理除外）。

| 档位 | 适用阶段 | Antigravity | Claude Code | Codex / ChatGPT |
|---|---|---|---|---|
| `🧠 深度推理档` | `polite-xqc`、跨模块 `grill-me` / `to-spec`、疑难排错、高危 `code-review` | `Carbon` / `Neon` | `Opus` | `GPT-5 High` / `o3` |
| `⚡ 主力工程档` | 规格锁死后的切片编码（`tdd-lite` / `implement`）、常规测试与 `code-review-lite` | `Hydrogen` | `Sonnet` | Codex 默认档 |
| `🪶 极速轻量档` | 纯文档/知识库同步、机械重命名、日志初筛、`flow-tour` | `Flash` | `Haiku` | `mini` |

---

## 常用维护命令

```bash
# 运行全部自测
npm test

# 查看本机现状（含工作区覆盖检查）
node bin/flow-kit.mjs doctor --workspace /path/to/repo

# 卸载并还原此前归档的散装技能
node bin/flow-kit.mjs uninstall --restore-backups
```
