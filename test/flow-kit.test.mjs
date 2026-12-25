import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import {
  FLOW_KIT_SKILLS,
  resolveEnvironment,
  runDoctor,
  runInstall,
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

  it("1. validates plugin.json keys, frontmatter-free rules/AGENTS.md, logo, and all 7 skills", () => {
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

    for (const sk of FLOW_KIT_SKILLS) {
      const skillMd = fs.readFileSync(path.join(REPO_DIR, "skills", sk, "SKILL.md"), "utf8");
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

    const env = resolveEnvironment({ homeDir: tmpHome, workspaceDir: tmpWorkspace, repoDir: REPO_DIR });
    const before = runDoctor(env);

    assert.equal(before.clients.antigravity.flowKitCollisions.length, 2);
    assert.equal(before.clients.codex.upstreamCoverage, "NATIVE_PLUGIN");
    assert.equal(before.clients.codex.flowKitCollisions.length, 1);
    assert.equal(before.clients["claude-code"].brokenLinks.length, 1);

    const installRes = runInstall(env, { agents: "antigravity,codex,claude-code" });
    assert.ok(installRes.backupDir, "Expected backup directory for archived collisions");
    assert.ok(fs.existsSync(path.join(installRes.backupDir, "backup-manifest.json")));

    // Verify unrelated skills untouched
    assert.ok(fs.existsSync(path.join(agSkills, "lark-im", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(codexSkills, "unity-mcp-skill", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(claudeSkills, "lark-base", "SKILL.md")));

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

    const env = resolveEnvironment({ homeDir: tmpHome, repoDir: REPO_DIR });
    runInstall(env, { agents: "codex", withGlobalRules: true });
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

    const env = resolveEnvironment({ homeDir: tmpHome, repoDir: REPO_DIR });
    runInstall(env, { agents: "antigravity" });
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

    const env = resolveEnvironment({ homeDir: tmpHome, workspaceDir: tmpWorkspace, repoDir: REPO_DIR });
    const res = runSyncUpstream(env, { profile: "dev", dryRun: true });

    assert.equal(res.skippedClients.length, 1);
    assert.equal(res.skippedClients[0].client, "codex");
    assert.deepEqual(res.installClients, ["antigravity", "claude-code"]);
    assert.equal(res.commands.length, 1);
    assert.equal(res.commands[0].args.includes("ask-matt"), false);
  });
});
