import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  FLOW_KIT_SKILLS,
  resolveEnvironment,
  runDoctor,
  runInstall,
  runUpdate,
  runCleanOld,
  runUninstall,
  runSyncUpstream,
  removeLinkOrManagedDir,
} from "../bin/flow-kit.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_DIR = path.resolve(__dirname, "..");

const VALID_ANTIGRAVITY_PLUGIN_KEYS = new Set([
  "name",
  "displayName",
  "version",
  "description",
  "logo",
  "suggestedPrompts",
  "author",
  "homepage",
  "repository",
  "disabled",
]);

function makeSkillDir(rootDir, name, content = null) {
  const dir = path.join(rootDir, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "SKILL.md"),
    content || `---\nname: ${name}\ndescription: Mock ${name}\n---\n\n# ${name}\n`,
    "utf8"
  );
  return dir;
}

function readSkill(name) {
  return fs.readFileSync(path.join(REPO_DIR, "skills", name, "SKILL.md"), "utf8");
}

describe("flow-kit manifests, skills, and CLI", () => {
  let tmpHome;
  let tmpWorkspace;

  beforeEach(() => {
    tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "flow-kit-home-"));
    tmpWorkspace = fs.mkdtempSync(path.join(os.tmpdir(), "flow-kit-ws-"));
  });

  afterEach(() => {
    if (tmpHome && fs.existsSync(tmpHome)) {
      fs.rmSync(tmpHome, { recursive: true, force: true });
    }
    if (tmpWorkspace && fs.existsSync(tmpWorkspace)) {
      fs.rmSync(tmpWorkspace, { recursive: true, force: true });
    }
  });

  it("1. validates plugin.json keys, frontmatter-free rules/AGENTS.md, logo, and all skills", () => {
    const pluginJson = JSON.parse(fs.readFileSync(path.join(REPO_DIR, "plugin.json"), "utf8"));
    for (const key of Object.keys(pluginJson)) {
      assert.ok(VALID_ANTIGRAVITY_PLUGIN_KEYS.has(key), `Unexpected plugin.json key: ${key}`);
    }
    assert.equal(pluginJson.name, "flow-kit");
    assert.ok(fs.existsSync(path.join(REPO_DIR, pluginJson.logo)));

    const rules = fs.readFileSync(path.join(REPO_DIR, "rules", "AGENTS.md"), "utf8");
    assert.equal(rules.startsWith("---"), false, "rules/AGENTS.md must NOT have YAML frontmatter");
    const lineCount = rules.trimEnd().split(/\r?\n/).length;
    assert.ok(lineCount <= 25, `rules/AGENTS.md should be <= 25 lines, got ${lineCount}`);

    const skillDirs = fs.readdirSync(path.join(REPO_DIR, "skills"), { withFileTypes: true })
      .filter(entry => entry.isDirectory()).map(entry => entry.name);
    assert.deepEqual([...FLOW_KIT_SKILLS].sort(), skillDirs.sort());
    for (const sk of FLOW_KIT_SKILLS) {
      const skillMd = readSkill(sk);
      assert.ok(skillMd.startsWith("---"), `${sk}/SKILL.md missing frontmatter`);
      assert.match(skillMd, new RegExp(`^name:\\s*${sk}\\s*$`, "m"));
      assert.match(skillMd, /^description:\s*.+/m);
    }
  });

  it("2. detects dirty workspace collisions, broken links, native Codex plugin, and archives safely", () => {
    // Seed Antigravity with colliding loose skills + unrelated lark-im
    const agSkills = path.join(tmpHome, ".gemini", "config", "skills");
    makeSkillDir(agSkills, "tdd-lite", "custom user tdd-lite");
    makeSkillDir(agSkills, "code-review-lite", "custom user review-lite");
    makeSkillDir(agSkills, "lark-im");

    // Seed Codex with native mattpocock-skills plugin + loose tdd-lite + personal skill + CRLF AGENTS.md
    const codexSkills = path.join(tmpHome, ".codex", "skills");
    const codexMpPluginSkills = path.join(
      tmpHome,
      ".codex",
      "plugins",
      "cache",
      "openai-curated-remote",
      "mattpocock-skills",
      "1.2.3",
      "skills"
    );
    makeSkillDir(codexMpPluginSkills, "tdd");
    makeSkillDir(codexMpPluginSkills, "grill-me");
    makeSkillDir(codexSkills, "tdd-lite", "codex custom tdd-lite");
    makeSkillDir(codexSkills, "unity-mcp-skill");
    const codexAgentsMd = path.join(tmpHome, ".codex", "AGENTS.md");
    fs.writeFileSync(codexAgentsMd, "# My Codex Rules\r\n- Keep things clean.\r\n", "utf8");

    // Seed Claude Code with a broken link + lark-base
    const claudeSkills = path.join(tmpHome, ".claude", "skills");
    fs.mkdirSync(claudeSkills, { recursive: true });
    makeSkillDir(claudeSkills, "lark-base");
    const missingTarget = path.join(tmpHome, "nonexistent-target-dir");
    fs.mkdirSync(missingTarget, { recursive: true });
    const brokenLink = path.join(claudeSkills, "tdd-lite");
    fs.symlinkSync(missingTarget, brokenLink, process.platform === "win32" ? "junction" : "dir");
    fs.rmSync(missingTarget, { recursive: true, force: true });

    const env = resolveEnvironment({
      homeDir: tmpHome,
      workspaceDir: tmpWorkspace,
      repoDir: REPO_DIR,
      vendorDir: path.join(tmpHome, "isolated-vendor"),
    });
    const before = runDoctor(env);

    assert.equal(before.clients.antigravity.flowKitCollisions.length, 2);
    assert.equal(before.clients.codex.upstreamCoverage, "NATIVE_PLUGIN");
    assert.equal(before.clients.codex.flowKitCollisions.length, 1);
    assert.equal(before.clients["claude-code"].brokenLinks.length, 1);

    const installRes = runInstall(env, { agents: "antigravity,codex,claude-code", noVendor: true });
    assert.ok(installRes.backupDir, "Expected backup directory for archived collisions");
    assert.ok(fs.existsSync(path.join(installRes.backupDir, "backup-manifest.json")));

    // Verify unrelated skills untouched
    assert.ok(fs.existsSync(path.join(agSkills, "lark-im", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(codexSkills, "unity-mcp-skill", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(claudeSkills, "lark-base", "SKILL.md")));
    for (const root of [codexSkills, claudeSkills]) {
      assert.ok(fs.existsSync(path.join(root, "simplify-lite", "SKILL.md")));
    }

    // Verify archived content preserved
    const archivedAgTdd = path.join(installRes.backupDir, "antigravity", "tdd-lite", "SKILL.md");
    assert.equal(fs.readFileSync(archivedAgTdd, "utf8"), "custom user tdd-lite");

    const after = runDoctor(env);
    assert.equal(after.clients.antigravity.flowKitStatus, "INSTALLED");
    assert.equal(after.clients.codex.flowKitStatus, "INSTALLED");
    assert.equal(after.clients["claude-code"].flowKitStatus, "INSTALLED");
    assert.equal(after.summary.collisions, 0);
    assert.equal(after.summary.brokenLinks, 0);
    assert.equal(after.summary.duplicateShadows, 0);
  });

  it("3. removes directory junction without touching target repo files", () => {
    const targetDir = path.join(tmpHome, "source-skill");
    fs.mkdirSync(targetDir, { recursive: true });
    const sentinel = path.join(targetDir, "SKILL.md");
    fs.writeFileSync(sentinel, "DO NOT DELETE", "utf8");

    const linkDir = path.join(tmpHome, "linked-skill");
    fs.symlinkSync(targetDir, linkDir, process.platform === "win32" ? "junction" : "dir");

    const removed = removeLinkOrManagedDir(linkDir);
    assert.equal(removed, true);
    assert.equal(fs.existsSync(linkDir), false);
    assert.equal(fs.readFileSync(sentinel, "utf8"), "DO NOT DELETE");
  });

  it("4. preserves user AGENTS.md content and CRLF endings across install/uninstall", () => {
    const codexDir = path.join(tmpHome, ".codex");
    fs.mkdirSync(codexDir, { recursive: true });
    const agentsMd = path.join(codexDir, "AGENTS.md");
    const original = "# Personal Rules\r\n- Rule 1\r\n- Rule 2\r\n";
    fs.writeFileSync(agentsMd, original, "utf8");

    const env = resolveEnvironment({
      homeDir: tmpHome,
      repoDir: REPO_DIR,
      vendorDir: path.join(tmpHome, "isolated-vendor"),
    });
    runInstall(env, { agents: "codex", withGlobalRules: true, noVendor: true });
    const withBlock = fs.readFileSync(agentsMd, "utf8");
    assert.ok(withBlock.includes("<!-- flow-kit:start -->"));
    assert.ok(withBlock.includes("\r\n"));

    // Idempotent second install
    runInstall(env, { agents: "codex", withGlobalRules: true });
    assert.equal(fs.readFileSync(agentsMd, "utf8"), withBlock);

    // Uninstall cleanly restores original byte-for-byte
    runUninstall(env, { agents: "codex" });
    assert.equal(fs.readFileSync(agentsMd, "utf8"), original);
  });

  it("5. uninstall --restore-backups puts archived loose skills back", () => {
    const agSkills = path.join(tmpHome, ".gemini", "config", "skills");
    makeSkillDir(agSkills, "tdd-lite", "original loose tdd-lite");

    const env = resolveEnvironment({
      homeDir: tmpHome,
      repoDir: REPO_DIR,
      vendorDir: path.join(tmpHome, "isolated-vendor"),
    });
    runInstall(env, { agents: "antigravity", noVendor: true });
    assert.equal(fs.existsSync(path.join(agSkills, "tdd-lite")), false);

    runUninstall(env, { agents: "antigravity", restoreBackups: true });
    assert.equal(fs.readFileSync(path.join(agSkills, "tdd-lite", "SKILL.md"), "utf8"), "original loose tdd-lite");
  });

  it("6. sync-upstream --dry-run skips native-plugin clients and respects project exclusions", () => {
    const codexMpPluginSkills = path.join(
      tmpHome,
      ".codex",
      "plugins",
      "cache",
      "openai-curated-remote",
      "mattpocock-skills",
      "1.2.3",
      "skills"
    );
    makeSkillDir(codexMpPluginSkills, "tdd");
    fs.mkdirSync(path.join(tmpHome, ".claude"), { recursive: true });
    fs.mkdirSync(path.join(tmpHome, ".gemini", "config"), { recursive: true });

    fs.mkdirSync(path.join(tmpWorkspace, ".agents"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpWorkspace, ".agents", "flow-project.md"),
      "# Project\n- excludeUpstream:\n  - pr\n  - ask-matt\n",
      "utf8"
    );

    const env = resolveEnvironment({
      homeDir: tmpHome,
      workspaceDir: tmpWorkspace,
      repoDir: REPO_DIR,
      vendorDir: path.join(tmpHome, "isolated-vendor"),
    });
    const res = runSyncUpstream(env, { profile: "dev", dryRun: true });

    assert.equal(res.skippedClients.length, 1);
    assert.equal(res.skippedClients[0].client, "codex");
    assert.deepEqual(res.installClients, ["antigravity", "claude-code"]);
    assert.equal(res.commands.length, 1);
    assert.equal(res.commands[0].args.includes("ask-matt"), false);
  });

  it("7. auto-clones nested .vendor/mattpocock-skills, builds flat index, and updates", () => {
    const mockUpstream = path.join(tmpHome, "mock-upstream-git");
    makeSkillDir(path.join(mockUpstream, "skills", "engineering"), "tdd");
    makeSkillDir(path.join(mockUpstream, "skills", "productivity"), "writing-for-agents");
    makeSkillDir(path.join(mockUpstream, "skills", "misc"), "migrate-to-shoehorn");

    const runGit = (args) => {
      const r = spawnSync("git", ["-C", mockUpstream, ...args], { encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
    };
    runGit(["init", "-b", "main"]);
    runGit(["config", "user.email", "test@example.com"]);
    runGit(["config", "user.name", "Test"]);
    runGit(["add", "-A"]);
    runGit(["commit", "-m", "init upstream"]);

    const vendorDir = path.join(tmpHome, "repo-vendor", "mattpocock-skills");
    const env = resolveEnvironment({
      homeDir: tmpHome,
      repoDir: REPO_DIR,
      vendorDir,
      upstreamGitUrl: mockUpstream,
    });
    fs.mkdirSync(path.join(tmpHome, ".gemini", "config"), { recursive: true });
    fs.mkdirSync(path.join(tmpHome, ".claude"), { recursive: true });

    const installRes = runInstall(env, { agents: "antigravity,claude-code" });
    assert.equal(installRes.vendor.status, "CLONED");
    assert.equal(installRes.vendor.flatSkillsCount, 3);
    assert.equal(fs.existsSync(path.join(env.repoFlatVendorDir, "writing-for-agents", "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(env.homeFlatVendorDir, "tdd", "SKILL.md")), true);

    const doc = runDoctor(env, { agents: "antigravity,claude-code" });
    assert.equal(doc.vendor.ready, true);
    assert.equal(doc.vendor.flatIndexReady, true);
    assert.equal(doc.clients["claude-code"].upstreamCoverage, "VENDOR_TIER2_READY");

    // Push a new nested skill to upstream and run update
    makeSkillDir(path.join(mockUpstream, "skills", "productivity"), "wayfinder");
    runGit(["add", "-A"]);
    runGit(["commit", "-m", "add wayfinder"]);

    const updRes = runUpdate(env, { agents: "antigravity,claude-code" });
    assert.equal(updRes.vendor.status, "UPDATED");
    assert.equal(updRes.vendor.flatSkillsCount, 4);
    assert.equal(fs.existsSync(path.join(env.homeFlatVendorDir, "wayfinder", "SKILL.md")), true);
  });

  it("8. degrades gracefully when offline or git clone fails without blocking flow-kit install", () => {
    const vendorDir = path.join(tmpHome, "repo-vendor", "mattpocock-skills");
    const env = resolveEnvironment({
      homeDir: tmpHome,
      repoDir: REPO_DIR,
      vendorDir,
      upstreamGitUrl: path.join(tmpHome, "does-not-exist.git"),
    });
    fs.mkdirSync(path.join(tmpHome, ".gemini", "config"), { recursive: true });

    const offRes = runInstall(env, { agents: "antigravity", offline: true });
    assert.equal(offRes.vendor.status, "SKIPPED_OFFLINE");

    const failRes = runInstall(env, { agents: "antigravity" });
    assert.equal(failRes.vendor.status, "WARN_CLONE_FAILED");
    assert.equal(fs.existsSync(vendorDir), false);

    const doc = runDoctor(env, { agents: "antigravity" });
    assert.equal(doc.clients.antigravity.flowKitStatus, "INSTALLED");
    assert.equal(doc.vendor.ready, false);
  });

  it("9. clean-old supports both --archive and direct --purge with safety guard and junction safety", () => {
    const vendorDir = path.join(tmpHome, "repo-vendor", "mattpocock-skills");
    const env = resolveEnvironment({
      homeDir: tmpHome,
      repoDir: REPO_DIR,
      vendorDir,
    });

    // Safety guard: refuse --purge when vendor is not ready
    assert.throws(() => runCleanOld(env, { mode: "purge" }), /Refusing to purge/);

    // Make vendor ready
    makeSkillDir(path.join(vendorDir, "skills"), "tdd");
    makeSkillDir(path.join(vendorDir, "skills"), "wayfinder");

    // Seed Antigravity with old loose upstream + junctioned upstream + unrelated skills
    const agSkills = path.join(tmpHome, ".gemini", "config", "skills");
    makeSkillDir(agSkills, "tdd");
    makeSkillDir(agSkills, "grill-me");
    makeSkillDir(agSkills, "migrate-to-shoehorn");
    makeSkillDir(agSkills, "lark-im");
    makeSkillDir(agSkills, "find-skills");

    const externalTarget = path.join(tmpHome, "external-wayfinder");
    fs.mkdirSync(externalTarget, { recursive: true });
    const sentinel = path.join(externalTarget, "SKILL.md");
    fs.writeFileSync(sentinel, "KEEP ME", "utf8");
    fs.symlinkSync(
      externalTarget,
      path.join(agSkills, "wayfinder"),
      process.platform === "win32" ? "junction" : "dir"
    );

    // Seed Codex with old loose upstream + personal skill
    const codexSkills = path.join(tmpHome, ".codex", "skills");
    makeSkillDir(codexSkills, "tdd", "codex old tdd");
    makeSkillDir(codexSkills, "unity-mcp-skill");

    // 1) Archive on Codex
    const archRes = runCleanOld(env, { mode: "archive", agents: "codex" });
    assert.equal(archRes.removedCount, 1);
    assert.ok(archRes.backupDir && fs.existsSync(archRes.backupDir));
    assert.equal(fs.existsSync(path.join(codexSkills, "tdd")), false);
    assert.equal(fs.existsSync(path.join(codexSkills, "unity-mcp-skill")), true);

    // 2) Direct purge on Antigravity + wipe backups
    const purgeRes = runCleanOld(env, { mode: "purge", agents: "antigravity", purgeBackups: true });
    assert.equal(purgeRes.removedCount, 4);
    assert.equal(purgeRes.backupDir, null);
    assert.equal(fs.existsSync(path.join(agSkills, "tdd")), false);
    assert.equal(fs.existsSync(path.join(agSkills, "grill-me")), false);
    assert.equal(fs.existsSync(path.join(agSkills, "migrate-to-shoehorn")), false);
    assert.equal(fs.existsSync(path.join(agSkills, "wayfinder")), false);
    assert.equal(fs.readFileSync(sentinel, "utf8"), "KEEP ME");
    assert.equal(fs.existsSync(path.join(agSkills, "lark-im")), true);
    assert.equal(fs.existsSync(path.join(agSkills, "find-skills")), true);
    assert.equal(fs.existsSync(env.backupRoot), false);
  });

  it("10. handles empty, no-trailing-newline, and mid-file fenced AGENTS.md edge cases", () => {
    const codexDir = path.join(tmpHome, ".codex");
    fs.mkdirSync(codexDir, { recursive: true });
    const agentsMd = path.join(codexDir, "AGENTS.md");
    const env = resolveEnvironment({
      homeDir: tmpHome,
      repoDir: REPO_DIR,
      vendorDir: path.join(tmpHome, "isolated-vendor"),
    });

    // Case A: Non-existent AGENTS.md -> install -> uninstall
    runInstall(env, { agents: "codex", withGlobalRules: true, noVendor: true });
    assert.ok(fs.readFileSync(agentsMd, "utf8").includes("<!-- flow-kit:start -->"));
    runUninstall(env, { agents: "codex" });
    assert.equal(fs.readFileSync(agentsMd, "utf8").trim(), "");

    // Case B: File with no trailing newline
    fs.writeFileSync(agentsMd, "# Rules\n- A", "utf8");
    runInstall(env, { agents: "codex", withGlobalRules: true, noVendor: true });
    runUninstall(env, { agents: "codex" });
    const afterB = fs.readFileSync(agentsMd, "utf8");
    assert.equal(afterB.includes("flow-kit:start"), false);
    assert.equal(afterB.trimEnd(), "# Rules\n- A");

    // Case C: Fenced block in the middle of a CRLF file
    const midOriginal = "# Top\r\n\r\n<!-- flow-kit:start -->\r\n__OLD_SENTINEL__\r\n<!-- flow-kit:end -->\r\n\r\n# Bottom\r\n";
    fs.writeFileSync(agentsMd, midOriginal, "utf8");
    runInstall(env, { agents: "codex", withGlobalRules: true, noVendor: true });
    const updatedMid = fs.readFileSync(agentsMd, "utf8");
    assert.ok(updatedMid.includes("# Top\r\n"));
    assert.ok(updatedMid.includes("# Bottom\r\n"));
    assert.equal(updatedMid.includes("__OLD_SENTINEL__"), false);

    runUninstall(env, { agents: "codex" });
    assert.equal(fs.readFileSync(agentsMd, "utf8"), "# Top\r\n\r\n# Bottom\r\n");
  });

  it("11. keeps version identical across all 4 manifest files", () => {
    const manifestPaths = [
      "package.json",
      "plugin.json",
      ".claude-plugin/plugin.json",
      ".codex-plugin/plugin.json",
    ];
    const versions = manifestPaths.map((rel) => {
      const json = JSON.parse(fs.readFileSync(path.join(REPO_DIR, rel), "utf8"));
      assert.match(json.version, /^\d+\.\d+\.\d+$/, `${rel} must have a valid semver version`);
      return { rel, version: json.version };
    });

    const expected = versions[0].version;
    for (const { rel, version } of versions) {
      assert.equal(version, expected, `${rel} version (${version}) must match package.json (${expected})`);
    }
  });

  it("12. keeps Checkpoint Card starter prompt in a standalone copyable code block", () => {
    const routingMatrix = fs.readFileSync(
      path.join(REPO_DIR, "skills", "flow-router", "references", "routing-matrix.md"),
      "utf8"
    );
    const cardStart = routingMatrix.indexOf("🚦 **【阶段收口");
    assert.notEqual(cardStart, -1, "routing-matrix.md must contain Checkpoint Card template");

    const cardSection = routingMatrix.slice(cardStart);
    assert.equal(
      /^>/m.test(cardSection),
      false,
      "Checkpoint Card template must not use '>' blockquotes"
    );

    const codeBlockMatch = cardSection.match(/^```text\r?\n([^\r\n]+)\r?\n```$/m);
    assert.ok(
      codeBlockMatch,
      "Checkpoint Card starter prompt must be in a standalone ```text fenced code block"
    );
    assert.ok(
      codeBlockMatch[1].trim().length > 0,
      "Checkpoint Card starter prompt code block must not be empty"
    );

    const rules = fs.readFileSync(path.join(REPO_DIR, "rules", "AGENTS.md"), "utf8");
    assert.match(rules, /standalone ````text` fenced code block/);
    assert.match(rules, /never a `>` blockquote/);
  });

  it("13. maps each requested outcome to its own next step", () => {
    const rows = readSkill("flow-router").split(/\r?\n/)
      .filter(line => line.startsWith("| "))
      .map(line => line.split("|").map(cell => cell.trim()));
    const cases = [
      [/mechanical edit/i, "Work directly"],
      [/domain task/i, "Dedicated skill"],
      [/open-ended design/i, "`polite-xqc`"],
      [/small scope gap/i, "`spec-lite`"],
      [/interview/i, "`grilling`"],
      [/draft a specification/i, "`to-spec`"],
      [/plan into tickets/i, "`to-tickets`"],
      [/reproducible bug/i, "`diagnosing-bugs-lite`"],
      [/flaky failure/i, "`diagnosing-bugs`"],
      [/routine implementation/i, "`tdd-lite`"],
      [/local simplification/i, "`simplify-lite`"],
      [/existing spec/i, "`implement`"],
      [/high-risk implementation/i, "`tdd`"],
      [/current behavior/i, "`how`"],
      [/historical rationale/i, "`why`"],
      [/ownership/i, "`architect`"],
      [/affected callers/i, "`blast-radius`"],
      [/document content/i, "`lark-shared` + `lark-doc`"],
      [/review/i, "`code-review-lite`"],
    ];
    for (const [task, expected] of cases) {
      const matches = rows.filter(([, trigger]) => task.test(trigger));
      assert.deepEqual(matches.map(([, , step]) => step), [expected], String(task));
    }
  });

  it("14. reassesses late risks and escalates the first failed fix, not the expected red run", () => {
    const router = readSkill("flow-router");
    for (const risk of ["persistence", "concurrency", "shared contract", "project risk paths"]) {
      assert.match(router, new RegExp(risk + ".*override diff size", "i"));
      for (const name of ["code-review-lite", "tdd-lite"]) {
        assert.match(readSkill(name), new RegExp(risk, "i"), name);
      }
    }
    for (const name of FLOW_KIT_SKILLS.filter(name => name.endsWith("-lite"))) {
      assert.match(readSkill(name), /risk.*`flow-router`/i, name);
    }
    assert.match(readSkill("tdd-lite"), /first failed green.*`diagnosing-bugs`/i);
    assert.match(readSkill("tdd-lite"), /expected Red failure/i);
    assert.doesNotMatch(readSkill("tdd-lite"), /fails twice/i);
    assert.match(readSkill("diagnosing-bugs-lite"), /first failed fix.*`diagnosing-bugs`/i);
  });

  it("15. keeps analysis read-only and never infers permission from upstream steps", () => {
    for (const doc of [readSkill("flow-router"), fs.readFileSync(path.join(REPO_DIR, "rules", "AGENTS.md"), "utf8")]) {
      assert.match(doc, /analysis-only.*review-only.*read-only/i);
      assert.match(doc, /commit.*publish.*external writes never grant authorization/i);
    }
    assert.doesNotMatch(readSkill("spec-lite"), /`to-spec`\s*→\s*`to-tickets`/);
    assert.doesNotMatch(readSkill("tdd-lite"), /`implement-spec` if multi-ticket/);
    assert.match(readSkill("diagnosing-bugs-lite"), /analysis-only.*read-only.*stop/i);
  });

  it("16. uses the same review scope for size, escalation and both review axes", () => {
    const review = readSkill("code-review-lite");
    assert.match(review, /full `code-review` for 200\+ changed lines.*more than three files.*multi-ticket release or high risk/i);
    assert.match(review, /delegate only when authorized.*both axes independently here/i);
    assert.match(review, /same scope.*both axes.*escalation/i);
    assert.match(review, /`git diff <base>\.\.\.HEAD`/);
    assert.match(review, /`svn status`.*`svn diff`/);
    assert.doesNotMatch(review, /`git diff --stat`|> 3 modules/);
    assert.match(readSkill("flow-router"), /review.*`code-review-lite`.*scope/i);
  });

  it("17. includes staged, unstaged and untracked work without mixing it into a branch review", () => {
    const review = readSkill("code-review-lite");
    const git = (...args) => {
      const result = spawnSync("git", args, { cwd: tmpWorkspace, encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout;
    };
    git("clone", "--quiet", "--local", "--no-hardlinks", REPO_DIR, ".");
    fs.appendFileSync(path.join(tmpWorkspace, "README.md"), "\nstaged change\n");
    git("add", "README.md");
    fs.appendFileSync(path.join(tmpWorkspace, "package.json"), "\n");
    fs.writeFileSync(path.join(tmpWorkspace, "new-task.md"), "new task\n");

    assert.ok(review.includes("`git diff HEAD`"));
    assert.ok(review.includes("`git ls-files --others --exclude-standard`"));
    const diff = git("diff", "HEAD");
    assert.match(diff, /diff --git a\/README.md /);
    assert.match(diff, /diff --git a\/package.json /);
    assert.equal(git("ls-files", "--others", "--exclude-standard").trim(), "new-task.md");
    assert.equal(git("diff", "HEAD...HEAD"), "");
  });

  it("18. limits simplification to authorized work and verifies behavior after edits", () => {
    const simplify = readSkill("simplify-lite");
    assert.match(simplify, /read-only.*suggestions/i);
    assert.match(simplify, /preserve.*comments.*why/i);
    assert.match(simplify, /rerun.*tests/i);
    for (const name of ["tdd-lite", "diagnosing-bugs-lite", "code-review-lite"]) {
      assert.match(readSkill(name), /`simplify-lite`/, name);
    }
    assert.match(readSkill("code-review-lite"), /`simplify-lite`.*read-only/i);
  });

  it("19. routes reviews and mixed investigation questions before collecting evidence", () => {
    const rules = fs.readFileSync(path.join(REPO_DIR, "rules", "AGENTS.md"), "utf8");
    assert.match(rules, /review.*`code-review-lite`.*before/i);
    for (const name of ["how", "why", "architect", "blast-radius"]) {
      assert.ok(rules.includes("`" + name + "`"), name);
    }
    assert.match(readSkill("flow-router"), /`why`.*`blast-radius`.*reuse/i);
    assert.match(readSkill("code-review-lite"), /supplied diff/i);
  });

  it("20. recommends a handoff only when the remaining work benefits", () => {
    const router = readSkill("flow-router");
    const matrix = fs.readFileSync(path.join(REPO_DIR, "skills/flow-router/references/routing-matrix.md"), "utf8");
    assert.match(router, /remaining context.*next step/i);
    assert.match(router, /never invent.*token/i);
    assert.match(router, /turn counts.*never trigger/i);
    assert.match(matrix, /once at a safe boundary/i);
    assert.match(matrix, /remaining context.*next step/i);
    assert.match(matrix, /pending changes and permissions/i);
    for (const doc of [router, matrix]) {
      assert.match(doc, /final reply and end the turn/i);
      assert.match(doc, /resume in this chat only when the user explicitly asks/i);
      assert.doesNotMatch(doc, /continue useful work unless asked to move|do not interrupt useful work/i);
    }
  });

  it("21. batches known reads without expanding a single pstack question into more workflows", () => {
    const rules = fs.readFileSync(path.join(REPO_DIR, "rules", "AGENTS.md"), "utf8");
    for (const doc of [rules, readSkill("flow-router")]) {
      assert.match(doc, /one call.*known.*skills/i);
      assert.match(doc, /technical answers.*`unslop`.*editing/i);
      assert.match(doc, /principle.*specific.*decision/i);
    }
    assert.match(rules, /one pstack question.*skip `flow-router`/i);
  });

  it("22. installs the pstack entry points and references offline without another plugin", () => {
    const env = resolveEnvironment({ homeDir: tmpHome, repoDir: REPO_DIR });
    const { skillsDir } = env.clients.codex;
    runInstall(env, { agents: "codex", mode: "copy", noVendor: true, withGlobalRules: true });
    const rules = fs.readFileSync(env.clients.codex.rulesFile, "utf8");
    for (const name of ["how", "why", "architect", "blast-radius", "unslop"]) {
      assert.ok(rules.includes("`" + name + "`"));
      const file = path.join(skillsDir, name, "SKILL.md");
      assert.ok(fs.existsSync(file), name);
      assert.equal(fs.readFileSync(file, "utf8"), readSkill(name));
    }
    const refs = path.join(skillsDir, "flow-router", "references");
    for (const name of ["principles.md", "pstack.md", "pstack-LICENSE"]) {
      assert.ok(fs.existsSync(path.join(refs, name)), name);
    }
    runUninstall(env, { agents: "codex" });
    for (const name of FLOW_KIT_SKILLS) assert.ok(!fs.existsSync(path.join(skillsDir, name)), name);
  });

  it("23. keeps direct investigations scoped and distinguishes impact analysis from runtime proof", () => {
    for (const name of ["how", "why", "architect", "blast-radius"]) {
      const doc = readSkill(name);
      assert.match(doc, /read-only/i, name);
      assert.doesNotMatch(doc, /\.cursor\/|pstack-plugin|FetchUpstream|disable-model-invocation/i);
    }
    assert.match(readSkill("how"), /entry point.*state/i);
    assert.match(readSkill("why"), /inference.*unknown/i);
    assert.match(readSkill("architect"), /two.*designs/i);
    const impact = readSkill("blast-radius");
    assert.match(impact, /analysis.only.*review.only.*read-only/i);
    assert.match(impact, /authorized.*run.*real code/i);
    assert.match(impact, /unverified/i);
    assert.match(readSkill("flow-router"), /references\/principles\.md/);
  });
});
