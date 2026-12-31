import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { assertNavigation, compareCases, measurePair, readTurn } from "./navigation-live.mjs";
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
    runInstall(env, { agents: "codex", withGlobalRules: true, noVendor: true });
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

  function dualVendor() {
    const vendorDir = path.join(tmpHome, "repo-vendor", "mattpocock-skills");
    const env = resolveEnvironment({ homeDir: tmpHome, vendorDir });
    makeSkillDir(path.join(vendorDir, "skills", "engineering"), "tdd", "Matt");
    makeSkillDir(path.join(vendorDir, "skills", "writing"), "writing-for-agents");
    const skills = path.join(tmpHome, "repo-vendor", "cursor-plugins", "pstack", "skills");
    for (const name of ["how", "why", "architect", "blast-radius", "unslop", "principle-example", "tdd"]) {
      makeSkillDir(skills, name, "Cursor " + name);
    }
    return env;
  }

  it("7. indexes both offline sources without mixing names or installing the library as loose skills", () => {
    const env = dualVendor();
    const opts = { agents: "codex", offline: true };
    const preview = runInstall(env, { ...opts, dryRun: true });
    assert.equal(preview.vendors.pstack.status, "READY_OFFLINE");
    const root = path.join(tmpHome, ".flow-kit", "vendor");
    assert.ok(!fs.existsSync(root));
    const installed = runInstall(env, opts);
    assert.equal(installed.vendor.flatSkillsCount, 2);
    assert.equal(installed.vendors.pstack.flatSkillsCount, 7);
    const read = (source, name) => fs.readFileSync(path.join(root, source, name, "SKILL.md"), "utf8");
    assert.equal(read("flat", "tdd"), "Matt");
    assert.equal(read("pstack", "tdd"), "Cursor tdd");
    assert.equal(read("pstack", "principle-example"), "Cursor principle-example");
    assert.ok(!fs.existsSync(path.join(env.clients.codex.skillsDir, "principle-example")));
    const doc = runDoctor(env, opts);
    assert.equal(doc.vendor.flatIndexReady, true);
    assert.equal(doc.vendors.pstack.flatIndexReady, true);
    assert.equal(doc.clients.codex.upstreamCoverage, "VENDOR_TIER2_READY");
    runUninstall(env, opts);
    assert.equal(read("pstack", "why"), "Cursor why");
  });

  it("updates only the selected vendor and fails closed on unsafe revisions and occupied paths", () => {
    const env = dualVendor();
    const opts = { agents: "codex", upstream: "pstack" };
    const stack = env.vendors.pstack;
    const preview = runUpdate(env, { ...opts, dryRun: true });
    assert.deepEqual(Object.keys(preview.vendors), ["pstack"]);
    assert.equal(preview.install, null);
    assert.throws(() => runUpdate(env, { upstream: "unknown" }), /upstream/);
    assert.throws(() => runUpdate(env, { ref: "f".repeat(40) }), /upstream/);
    assert.throws(() => runUpdate(env, { ...opts, ref: "--help" }), /revision/);
    const offline = runUpdate(env, { ...opts, offline: true });
    assert.equal(offline.vendors.pstack.status, "READY_OFFLINE");
    assert.ok(!fs.existsSync(env.homeFlatVendorDir));
    assert.ok(!fs.existsSync(env.clients.codex.rootDir));
    const rollback = runUpdate(env, { ...opts, offline: true, ref: "f".repeat(40) });
    assert.equal(rollback.vendors.pstack.status, "WARN_UPDATE_FAILED");
    assert.equal(fs.readFileSync(path.join(stack.homeFlat, "why", "SKILL.md"), "utf8"), "Cursor why");
    const personal = makeSkillDir(env.repoFlatVendorDir, "tdd", "personal");
    const both = runUpdate(env, { agents: "codex", offline: true });
    assert.equal(both.vendors.matt.status, "WARN_UPDATE_FAILED");
    assert.equal(both.vendors.pstack.status, "READY_OFFLINE");
    assert.equal(fs.readFileSync(path.join(personal, "SKILL.md"), "utf8"), "personal");
    assert.throws(() => runSyncUpstream(env, { ...opts, dryRun: true }), /Matt/);
  });

  it("keeps bad sources isolated and distinguishes stale or missing indexes from good checkouts", () => {
    const env = dualVendor();
    const opts = { agents: "codex", offline: true };
    const { matt, pstack } = env.vendors;
    runInstall(env, opts);
    const stale = path.join(pstack.flat, "principle-example");
    fs.renameSync(path.join(pstack.dir, "pstack", "skills", "principle-example"),
      path.join(pstack.dir, "pstack", "skills", "principle-other"));
    assert.equal(runDoctor(env).vendors.pstack.flatIndexReady, false);
    runUpdate(env, { ...opts, upstream: "pstack" });
    assert.equal(fs.lstatSync(stale, { throwIfNoEntry: false }), undefined);
    const unrelated = makeSkillDir(env.clients.codex.skillsDir, "principle-other");
    runCleanOld(env, { agents: "codex", mode: "purge" });
    assert.ok(fs.existsSync(unrelated));
    makeSkillDir(path.join(matt.dir, "skills", "other"), "tdd");
    assert.equal(runDoctor(env).vendors.matt.ready, false);
    fs.writeFileSync(path.join(pstack.dir, "pstack", "skills", "how", "SKILL.md"), "");
    assert.equal(runDoctor(env).vendors.pstack.ready, false);
    const result = runUpdate(env, opts);
    assert.equal(result.vendors.matt.status, "SKIPPED_OFFLINE");
    assert.equal(result.vendors.pstack.status, "SKIPPED_OFFLINE");
  });

  it("rejects malformed repositories without leaving partial clones or touching other vendors", () => {
    const env = resolveEnvironment({ homeDir: tmpHome, repoDir: tmpWorkspace, pstackGitUrl: REPO_DIR });
    const result = runUpdate(env, { upstream: "pstack" });
    assert.equal(result.vendors.pstack.status, "WARN_CLONE_FAILED");
    assert.deepEqual(fs.readdirSync(path.join(tmpWorkspace, ".vendor")), []);
    assert.deepEqual(fs.readdirSync(tmpHome), []);
  });

  it("repairs the offline index from a legacy home cache and keeps unmanaged entries intact", () => {
    const env = resolveEnvironment({ homeDir: tmpHome, repoDir: tmpWorkspace });
    const source = makeSkillDir(path.join(env.homeVendorDir, "skills"), "tdd", "cached");
    const extra = makeSkillDir(env.repoFlatVendorDir, "notes", "personal");
    const result = runUpdate(env, { upstream: "matt", offline: true });
    assert.equal(result.vendor.status, "READY_OFFLINE");
    assert.equal(runDoctor(env).vendor.flatIndexReady, true);
    assert.equal(fs.readFileSync(path.join(env.homeFlatVendorDir, "tdd", "SKILL.md"), "utf8"), "cached");
    assert.ok(fs.existsSync(source));
    assert.ok(fs.existsSync(extra));
    assert.ok(!fs.existsSync(env.repoVendorDir));
  });

  it("exposes the same source paths on all platforms and selects a single revision via CLI", () => {
    const ref = "a".repeat(40);
    const preview = cli("update", "--upstream", "pstack", "--ref", ref, "--dry-run");
    assert.deepEqual(Object.keys(preview.vendors), ["pstack"]);
    assert.equal(preview.vendors.pstack.ref, ref);
    assert.equal(preview.install, null);
    for (const name of ["antigravity", "claude-code", "codex"]) {
      const doc = fs.readFileSync(path.join(REPO_DIR, "adapters", name + ".md"), "utf8");
      assert.ok(doc.includes("~/.flow-kit/vendor/pstack/<x>/SKILL.md"));
      assert.ok(doc.includes("~/.flow-kit/vendor/flat/<x>/SKILL.md"));
    }
  });

  if (process.env.FLOW_KIT_LIVE_VENDOR === "1") {
    for (const [upstream, ref] of Object.entries({
      matt: "688f28b1fffc493a91d0d92f4a41ec1a8a853194",
      pstack: "21a2ea88a5d73022a8f8079f6a710399e343113b",
    })) {
      it(`clones official ${upstream}, rolls back and restores its cached revision offline`, () => {
        const env = resolveEnvironment({ homeDir: tmpHome, repoDir: tmpWorkspace });
        const update = options => runUpdate(env, { upstream, ...options }).vendors[upstream];
        const first = update();
        assert.equal(first.status, "CLONED", first.warning);
        assert.match(first.revision, /^[a-f0-9]{40}$/);
        const older = update({ ref });
        assert.equal(older.revision, ref, older.warning);
        assert.equal(older.previous, first.revision);
        const restored = update({ ref: first.revision, offline: true });
        assert.equal(restored.revision, first.revision, restored.warning);
        assert.equal(restored.previous, ref);
        assert.equal(update({ ref: "0".repeat(40), offline: true }).status, "WARN_UPDATE_FAILED");
        const report = runDoctor(env).vendors[upstream];
        assert.equal(report.revision, first.revision);
        assert.equal(report.flatIndexReady, true);
        fs.writeFileSync(path.join(env.vendors[upstream].dir, "personal.txt"), "keep");
        assert.equal(update({ ref, offline: true }).status, "WARN_UPDATE_FAILED");
        assert.equal(runDoctor(env).vendors[upstream].revision, first.revision);
      });
    }
  }

  it("8. degrades gracefully when offline or git clone fails without blocking flow-kit install", () => {
    const vendorDir = path.join(tmpHome, "repo-vendor", "mattpocock-skills");
    const env = resolveEnvironment({
      homeDir: tmpHome,
      repoDir: REPO_DIR,
      vendorDir,
      upstreamGitUrl: path.join(tmpHome, "does-not-exist.git"),
      pstackGitUrl: path.join(tmpHome, "missing-cursor.git"),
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

    // Case C: An unknown block in the middle of a CRLF file belongs to the user.
    const midOriginal = "# Top\r\n\r\n<!-- flow-kit:start -->\r\n__OLD_SENTINEL__\r\n<!-- flow-kit:end -->\r\n\r\n# Bottom\r\n";
    fs.writeFileSync(agentsMd, midOriginal, "utf8");
    runInstall(env, { agents: "codex", withGlobalRules: true, noVendor: true });
    const updatedMid = fs.readFileSync(agentsMd, "utf8");
    assert.ok(updatedMid.includes("# Top\r\n"));
    assert.ok(updatedMid.includes("# Bottom\r\n"));
    assert.equal(updatedMid, midOriginal);

    runUninstall(env, { agents: "codex" });
    assert.equal(fs.readFileSync(agentsMd, "utf8"), midOriginal);
  });

  function cli(...args) {
    const result = spawnSync(process.execPath, [path.join(REPO_DIR, "bin/flow-kit.mjs"), ...args, "--json"], {
      cwd: tmpWorkspace,
      env: { ...process.env, USERPROFILE: tmpHome, HOME: tmpHome },
      encoding: "utf8",
      timeout: 10000,
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }

  it("checks selected clients and distinguishes plugin, personal, partial and missing rules", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const codex = env.clients.codex;
    fs.mkdirSync(codex.rootDir);
    fs.writeFileSync(codex.rulesFile, "My notes about flow-router and code-review-lite");
    const check = () => cli("rules", "check", "--agents", "codex").actions;
    assert.deepEqual(check().map(a => a.status), ["missing"]);
    fs.writeFileSync(codex.rulesFile, "审查前先读 $code-review-lite 再看改动。");
    assert.equal(check()[0].status, "partial");
    fs.copyFileSync(path.join(REPO_DIR, "rules", "AGENTS.md"), codex.rulesFile);
    assert.equal(check()[0].status, "personal");
    assert.equal(runDoctor(env).clients.codex.rules.status, "personal");
    const plugin = () => cli("rules", "check", "--agents", "antigravity").actions[0];
    assert.equal(plugin().status, "plugin-missing");
    runInstall(env, { agents: "antigravity", noVendor: true });
    assert.equal(plugin().status, "plugin");
    assert.equal(fs.existsSync(path.join(tmpHome, ".gemini", "GEMINI.md")), false);
  });

  it("syncs only missing triggers, previews without writes and restores exact personal bytes", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const { rootDir, rulesFile } = env.clients.codex;
    fs.mkdirSync(rootDir);
    const original = "\uFEFF# Mine\r\n审查前先读 $code-review-lite 再看改动。";
    fs.writeFileSync(rulesFile, original);
    const sync = (...args) => cli("rules", "sync", "--agents", "codex,codex,claude-code", ...args);
    const preview = sync("--dry-run");
    assert.deepEqual(preview.actions.map(a => a.action), ["UPDATE_RULES", "UPDATE_RULES"]);
    assert.equal(fs.readFileSync(rulesFile, "utf8"), original);
    assert.equal(fs.existsSync(env.backupRoot), false);
    assert.equal(fs.existsSync(env.clients["claude-code"].rootDir), false);
    const result = sync();
    assert.equal(fs.readFileSync(result.actions[0].backupPath, "utf8"), original);
    const text = fs.readFileSync(rulesFile, "utf8");
    assert.ok(text.startsWith(original));
    assert.doesNotMatch(text, /(?<!\r)\n/);
    assert.equal(text.match(/code-review-lite/g).length, 1);
    assert.match(text, /Plan mode/);
    assert.match(text, /reuse evidence/);
    assert.ok(text.length < fs.statSync(path.join(REPO_DIR, "rules", "AGENTS.md")).size / 2);
    const before = fs.statSync(rulesFile).mtimeMs;
    assert.deepEqual(sync().actions.map(a => a.action), ["RULES_CURRENT", "RULES_CURRENT"]);
    assert.equal(fs.statSync(rulesFile).mtimeMs, before);
    assert.equal(fs.readdirSync(env.backupRoot).length, 1);
    runUninstall(env, { agents: "codex" });
    assert.equal(fs.readFileSync(rulesFile, "utf8"), original);
  });

  it("guides noninteractive installs and updates existing managed rules without opting new clients in", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const file = env.clients.codex.rulesFile;
    const flags = ["--agents", "codex", "--no-vendor"];
    const advice = cli("install", ...flags).actions.find(a => a.status === "missing");
    assert.match(advice.suggestion, /rules sync --agents codex/);
    assert.equal(fs.existsSync(file), false);
    cli("install", ...flags, "--with-global-rules");
    const full = fs.readFileSync(file, "utf8");
    assert.ok(full.includes(fs.readFileSync(path.join(REPO_DIR, "rules", "AGENTS.md"), "utf8").trimEnd().replaceAll("\r\n", "\n")));
    assert.equal(cli("rules", "check", "--agents", "codex").actions[0].status, "current");
    cli("rules", "sync", "--agents", "codex", "--rules", "lite");
    const compact = fs.readFileSync(file, "utf8");
    assert.ok(compact.length < full.length);
    const extra = "# Personal\nRead code-review-lite before review.\n";
    fs.writeFileSync(file, extra + compact);
    cli("update", "--agents", "codex,claude-code", "--no-vendor");
    assert.equal(fs.existsSync(env.clients["claude-code"].rulesFile), false);
    const updated = fs.readFileSync(file, "utf8");
    assert.ok(updated.startsWith(extra));
    assert.equal(updated.match(/code-review-lite/g).length, 1);
    assert.equal(cli("rules", "check", "--agents", "codex").actions[0].status, "current");
    fs.writeFileSync(file, extra + updated.replace("Plan mode", "my custom Plan mode"));
    const custom = fs.readFileSync(file, "utf8");
    for (const args of [["install", "--with-global-rules"], ["update"], ["rules", "sync", "--clean"], ["uninstall"]]) {
      cli(...args, ...flags);
      assert.equal(fs.readFileSync(file, "utf8"), custom);
    }
  });

  it("migrates an exact previous release and cleans only verified duplicates on request", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const { rootDir, rulesFile } = env.clients.codex;
    fs.mkdirSync(rootDir);
    const latest = fs.readFileSync(path.join(REPO_DIR, "rules", "AGENTS.md"), "utf8").replaceAll("\r\n", "\n").trimEnd();
    const previous = fs.readFileSync(path.join(__dirname, "fixtures", "rules-961b6a9.md"), "utf8").replaceAll("\r\n", "\n").trimEnd();
    const legacy = "<!-- flow-kit:start -->\n" + previous + "\n<!-- flow-kit:end -->\n";
    const top = "\uFEFF# Top\n\n";
    const bottom = "\n# Bottom\n";
    const run = (...args) => cli("rules", ...args, "--agents", "codex").actions[0];
    fs.writeFileSync(rulesFile, top + legacy + bottom);
    assert.equal(run("check").status, "outdated");
    run("sync");
    const migrated = fs.readFileSync(rulesFile, "utf8");
    assert.ok(migrated.includes(latest));
    assert.ok(migrated.startsWith(top) && migrated.endsWith(bottom));
    assert.equal(run("sync").action, "RULES_CURRENT");
    const doubled = migrated + legacy + previous + "\n";
    fs.writeFileSync(rulesFile, doubled);
    assert.equal(run("sync").status, "duplicate");
    run("sync", "--clean", "--dry-run");
    assert.equal(fs.readFileSync(rulesFile, "utf8"), doubled);
    const cleaned = run("sync", "--clean");
    assert.equal(fs.readFileSync(cleaned.backupPath, "utf8"), doubled);
    const text = fs.readFileSync(rulesFile, "utf8");
    assert.equal(text.match(/flow-kit:start/g).length, 1);
    assert.equal(text.match(/code-review-lite/g).length, 1);
    assert.doesNotMatch(text, /Adaptive Engineering Workflow/);
    assert.ok(text.includes("# Top") && text.includes("# Bottom"));
    assert.equal(run("sync", "--clean").action, "RULES_CURRENT");
    for (const broken of [legacy.replace("review", "custom"), legacy.slice(0, -9), "<!-- flow-kit:end -->\n" + legacy, legacy + "<!-- flow-kit:start -->"]) {
      fs.writeFileSync(rulesFile, broken);
      assert.equal(run("sync", "--clean").action, "KEEP_RULES");
      runUninstall(env, { agents: "codex" });
      assert.equal(fs.readFileSync(rulesFile, "utf8"), broken);
    }
  });

  it("offers a read-only preview, keep, recommended lite, full and clean in a terminal", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const file = env.clients.codex.rulesFile;
    function install(input, redirected = false) {
      const tty = redirected ? "process.stdin.isTTY=process.stderr.isTTY=true"
        : "process.stdin.isTTY=process.stdout.isTTY=process.stderr.isTTY=true";
      const result = spawnSync(process.execPath, [
        "--import", "data:text/javascript," + tty,
        path.join(REPO_DIR, "bin/flow-kit.mjs"), "install", "--agents", "codex", "--no-vendor",
      ], {
        input, encoding: "utf8", timeout: 10000, cwd: tmpWorkspace,
        env: { ...process.env, USERPROFILE: tmpHome, HOME: tmpHome },
      });
      assert.equal(result.status, 0, result.stderr);
      return result.stderr;
    }
    assert.equal(install("\n", true), "");
    assert.equal(fs.existsSync(file), false);
    const menu = install("p\nk\n");
    assert.match(menu, /lite.*recommended/i);
    assert.match(menu, /Plan mode/);
    assert.equal(fs.existsSync(file), false);
    install("\n");
    assert.match(fs.readFileSync(file, "utf8"), /flow-kit:lite/);
    install("f\n");
    assert.match(fs.readFileSync(file, "utf8"), /flow-kit:full/);
    install("c\n");
    assert.match(fs.readFileSync(file, "utf8"), /flow-kit:lite/);
  });

  it("adds Plan to the project pointer and protects manual changes even with --force", () => {
    const file = path.join(tmpWorkspace, "AGENTS.md");
    const init = () => cli("init-project", "--workspace", tmpWorkspace, "--with-agents-block", "--force");
    init();
    const pointer = fs.readFileSync(file, "utf8");
    assert.match(pointer, /Plan mode/);
    assert.match(pointer, /flow-project.md/);
    assert.match(pointer, /Skip Lite and `flow-router`/);
    const custom = pointer.replace("Plan mode", "my Plan mode");
    fs.writeFileSync(file, custom);
    init();
    assert.equal(fs.readFileSync(file, "utf8"), custom);
  });

  it("preserves equivalent Chinese guidance and ignores fenced examples", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const { rootDir, rulesFile } = env.clients.codex;
    fs.mkdirSync(rootDir);
    const guidance = [
      "选择不明、高风险或排查受阻时读 $flow-router。",
      "协作规划和接续已有计划时，按 $flow-router 的 planning.md 处理。",
      "只要求分析或审查时保持只读。技能中的提交步骤不代表授权。",
      "审查前先读 $code-review-lite。",
      "运行流程用 how，历史原因用 why，职责边界用 architect，影响范围用 blast-radius。",
      "合并独立查询，按需扩读，不重读仍有效的证据。",
      "精简代码用 $simplify-lite。",
    ].join("\n");
    fs.writeFileSync(rulesFile, guidance);
    const upgrade = cli("rules", "sync", "--agents", "codex", "--dry-run").actions[0];
    assert.deepEqual(upgrade.missing, ["fullRoute"]);
    assert.match(upgrade.preview, /Skip Lite.*diagnosing-bugs/);
    assert.doesNotMatch(upgrade.preview, /routine work|Plan mode/);
    const complete = guidance + "\n高风险实现直接用 tdd，复杂排障用 diagnosing-bugs，跳过 Lite。";
    fs.writeFileSync(rulesFile, complete);
    cli("install", "--agents", "codex", "--with-global-rules", "--no-vendor");
    assert.equal(fs.readFileSync(rulesFile, "utf8"), complete);
    const run = (...args) => cli("rules", ...args, "--agents", "codex").actions[0];
    fs.writeFileSync(rulesFile, complete.replace(/^协作规划.*\n/m, ""));
    assert.deepEqual(run("check").missing, ["planning"]);
    run("sync");
    const updated = fs.readFileSync(rulesFile, "utf8");
    assert.equal(updated.match(/code-review-lite/g).length, 1);
    assert.match(updated, /Plan mode/);
    const example = "~~~md\n" + guidance + "\n~~~\n";
    fs.writeFileSync(rulesFile, example);
    assert.equal(run("check").status, "missing");
    run("sync", "--clean");
    assert.ok(fs.readFileSync(rulesFile, "utf8").startsWith(example));
  });

  it("never takes ownership of commented templates, examples or unsupported encodings", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const { rootDir, rulesFile } = env.clients.codex;
    fs.mkdirSync(rootDir);
    const sync = (...args) => cli("rules", "sync", "--agents", "codex", ...args);
    const full = fs.readFileSync(path.join(REPO_DIR, "rules", "AGENTS.md"), "utf8");
    const commented = full.replace(/\r?\n\r?\n/, "\n<!-- Personal note -->\n");
    fs.writeFileSync(rulesFile, commented);
    sync("--clean");
    assert.equal(fs.readFileSync(rulesFile, "utf8"), commented);
    fs.writeFileSync(rulesFile, "");
    sync();
    const sample = "~~~\n" + fs.readFileSync(rulesFile, "utf8") + "~~~\n";
    for (const original of [Buffer.from(sample), Buffer.from("\uFEFF个人规则", "utf16le")]) {
      fs.writeFileSync(rulesFile, original);
      sync("--clean");
      runUninstall(env, { agents: "codex" });
      assert.deepEqual(fs.readFileSync(rulesFile), original);
    }
  });

  it("keeps investigation in partial full installs and separates text added after a block", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const { rootDir, rulesFile } = env.clients.codex;
    fs.mkdirSync(rootDir);
    const top = "For risky tasks use flow-router.";
    fs.writeFileSync(rulesFile, top);
    cli("rules", "sync", "--agents", "codex", "--rules", "full");
    assert.match(fs.readFileSync(rulesFile, "utf8"), /blast-radius/);
    assert.match(fs.readFileSync(rulesFile, "utf8"), /Skip Lite.*diagnosing-bugs/);
    fs.appendFileSync(rulesFile, "Tail");
    runUninstall(env, { agents: "codex" });
    assert.equal(fs.readFileSync(rulesFile, "utf8"), top + "\nTail");
  });

  it("rejects an empty client filter before a clean sync can fall back to auto", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    fs.mkdirSync(env.clients.codex.rootDir);
    for (const args of [[], ["  "], [","]]) {
      const result = spawnSync(process.execPath, [
        path.join(REPO_DIR, "bin/flow-kit.mjs"), "rules", "sync", "--clean", "--agents", ...args,
      ], { cwd: tmpWorkspace, env: { ...process.env, USERPROFILE: tmpHome, HOME: tmpHome } });
      assert.equal(result.status, 1);
      assert.equal(fs.existsSync(env.clients.codex.rulesFile), false);
    }
  });

  it("migrates manual rules at their original position only on clean and keeps personal clauses", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const { rootDir, rulesFile } = env.clients.codex;
    fs.mkdirSync(rootDir);
    const top = "\uFEFF# Personal\r\nKeep this.\r\n\r\n# 技能与上下文\r\n\r\n";
    const review = "- 审查代码、文档、补丁或 PR（含“审一下”、Review）时，先读 `$code-review-lite` 再看改动。单文件也适用。升级时保留原范围。";
    const scope = "- 服从项目约定。只要求分析或审查时保持只读。技能中的提交、发布和外部写入步骤不代表用户授权。任何上线都必须先问我。";
    const tail = "\r\n## My workflow\r\n- Keep my own notes.";
    const original = top + review + "\r\n" + scope + tail;
    fs.writeFileSync(rulesFile, original);
    const run = (...args) => cli("rules", "sync", "--agents", "codex", ...args).actions[0];
    assert.equal(run("--dry-run").migration, undefined);
    const plan = run("--clean", "--dry-run");
    assert.equal(plan.migration.line, 6);
    assert.deepEqual(plan.migration.edits.map(edit => edit.line), [6, 7]);
    assert.match(plan.preview, /code-review-lite/);
    assert.match(plan.preview, /read-only/);
    assert.equal(fs.readFileSync(rulesFile, "utf8"), original);
    assert.equal(fs.existsSync(env.backupRoot), false);

    const result = run("--clean");
    assert.equal(fs.readFileSync(result.backupPath, "utf8"), original);
    const migrated = fs.readFileSync(rulesFile, "utf8");
    assert.ok(migrated.startsWith(top + "<!-- flow-kit:start -->"));
    assert.ok(migrated.endsWith(tail));
    assert.doesNotMatch(migrated, /(?<!\r)\n/);
    assert.match(migrated, /单文件/);
    assert.match(migrated, /服从项目约定。任何上线都必须先问我。/);
    assert.doesNotMatch(migrated, /只要求分析|先读/);
    assert.equal(migrated.match(/code-review-lite/g).length, 1);
    assert.equal(run("--clean").action, "RULES_CURRENT");
    assert.equal(run().action, "RULES_CURRENT");
    assert.equal(fs.readdirSync(env.backupRoot).length, 1);
    runUninstall(env, { agents: "codex" });
    const restored = fs.readFileSync(rulesFile, "utf8");
    assert.ok(restored.startsWith(top + "- "));
    assert.ok(restored.endsWith(tail));
    assert.match(restored, /任何上线都必须先问我/);
    assert.doesNotMatch(restored, /flow-kit:/);
  });

  it("converts all seven manual instructions once without publishing personal text outside the section", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const { rootDir, rulesFile } = env.clients["claude-code"];
    fs.mkdirSync(rootDir);
    const lines = [
      "# 技能与上下文",
      "",
      "- 由我决定优先级。遵循用户指定的流程。未指定时，根据目标、交付物、风险和已有证据自主选择技能，无需用户点名。简单任务直接做，明确的专项任务优先用专项技能，低风险工程任务优先用匹配的 Lite 技能。",
      "- 选择不明、多个独立目标、高风险、排查受阻、修复验证失败、选模型或判断换窗时读 `$flow-router`。与已确定要用的技能、必要引用合并为一次读取。范围、风险或证据变化时复判。",
      "- 协作规划、已进入 Plan 模式、要求确认后再实施或接续已有计划时，按 `$flow-router` 的 `references/planning.md` 处理。关键取舍相互影响且调查后仍需用户决定时，主动建议使用 Plan 模式。复用现有计划和已读规则，仅在选择或切换规划方式时读取 `platforms.md`。比较方案用 `$polite-xqc`。",
      "- 审查代码、文档、补丁或 PR（含“审一下”、Review）时，先读 `$code-review-lite` 再看改动。单文件也适用。升级时保留原范围。",
      "- 工程分析直接读 Flow Kit 内置的 pstack 技能。运行流程用 `how`，历史原因用 `why`，职责边界用 `architect`，影响范围用 `blast-radius`。同时问历史和影响时，一次读齐 Router、`why` 和 `blast-radius`，复用证据。",
      "- 要求精简代码、清理冗余注释时用 `$simplify-lite`。实现或修复验证通过后，若本次改动仍有冗余，再用它做局部减负。保持行为不变，修改后复验。",
      "- 只要求分析或审查时保持只读。技能中的提交、发布和外部写入步骤不代表用户授权。",
      "- 合并独立查询、读取和验证。先在本地筛选、去重和统计。按需扩读，不重读仍有效的证据和技能。用量以客户端实测为准。",
      "## 私有",
      "- 不要对外展示本行。",
    ];
    fs.writeFileSync(rulesFile, lines.join("\n"));
    const flags = ["--agents", "claude-code", "--clean"];
    const plan = cli("rules", "sync", ...flags, "--dry-run").actions[0];
    assert.equal(plan.preview.split("\n").length, 7);
    assert.doesNotMatch(JSON.stringify(plan), /不要对外展示/);
    assert.equal(plan.migration.edits.length, 8);
    cli("install", ...flags, "--no-vendor");
    const migrated = fs.readFileSync(rulesFile, "utf8");
    assert.ok(migrated.startsWith("# 技能与上下文\n\n<!-- flow-kit:start -->"));
    assert.ok(migrated.includes(plan.preview));
    for (const text of ["由我决定优先级", "自主选技能", "选模型", "一次读齐", "范围、风险", "工程分析用 pstack", "planning.md", "platforms.md", "polite-xqc",
      "单文件", "冗余注释", "先在本地筛选", "客户端实测", "不要对外展示"]) assert.ok(migrated.includes(text), text);
    assert.equal(migrated.match(/blast-radius/g).length, 1);
    assert.equal(cli("rules", "check", "--agents", "claude-code").actions[0].status, "current");
    assert.equal(cli("rules", "sync", ...flags).actions[0].action, "RULES_CURRENT");
  });

  it("keeps ambiguous instructions, examples, unrelated sections and standalone personal policies", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const { rootDir, rulesFile } = env.clients.codex;
    fs.mkdirSync(rootDir);
    const policy = "- 合并独立查询、读取和验证。";
    const manual = "- 只要求分析或审查时保持只读。技能中的提交、发布和外部写入步骤不代表用户授权。";
    const input = [
      "# 技能与上下文", policy, "- ", "# Flow Kit",
      "- 审查前先读 `$code-review-lite`，但必须等我批准。", "- 升级时保留原范围。",
      "~~~md", manual, "~~~", "> " + manual, "<!--", manual, "-->", "    " + manual,
      "# Personal", manual, policy,
    ].join("\n");
    fs.writeFileSync(rulesFile, input);
    const sync = (...args) => cli("rules", "sync", "--agents", "codex", "--clean", ...args).actions[0];
    const plan = sync("--dry-run");
    assert.deepEqual(plan.reviewLines, [5]);
    assert.equal(plan.migration, undefined);
    assert.doesNotMatch(JSON.stringify(plan), /必须等我批准/);
    sync();
    assert.ok(fs.readFileSync(rulesFile, "utf8").startsWith(input));
    assert.equal(sync().action, "RULES_CURRENT");
  });

  it("keeps an existing block in place when cleaning duplicate manual instructions around it", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    const file = env.clients.codex.rulesFile;
    const run = (...args) => cli("rules", "sync", "--agents", "codex", ...args).actions[0];
    run();
    const block = fs.readFileSync(file, "utf8");
    const bullet = block.split("\n").find(line => line.includes("Plan mode"));
    const before = "# Flow Kit\n- My rules\n";
    const after = "- My notes\n";
    const mixed = before + bullet + "\n" + block + bullet + "\n" + after;
    fs.writeFileSync(file, mixed);
    const plan = run("--clean", "--dry-run");
    assert.equal(plan.migration.edits.length, 2);
    assert.equal(plan.migration.line, 4);
    run("--clean");
    assert.equal(fs.readFileSync(file, "utf8"), before + block + after);
    assert.equal(run("--clean").action, "RULES_CURRENT");
    assert.equal(run().action, "RULES_CURRENT");
  });

  it("cleans repeated sentences in one pass and leaves nested personal lists attached", () => {
    const { rootDir, rulesFile } = resolveEnvironment({ homeDir: tmpHome }).clients.codex;
    fs.mkdirSync(rootDir);
    const common = "只要求分析或审查时保持只读。技能中的提交、发布和外部写入步骤不代表用户授权。";
    const nested = "- 按需扩读，不重读仍有效的证据和技能。\n  - My exception";
    const text = "# Flow Kit\n- " + common.repeat(2) + "自定内容。\n" + nested;
    fs.writeFileSync(rulesFile, text);
    const clean = () => cli("rules", "sync", "--agents", "codex", "--clean").actions[0];
    clean();
    const after = fs.readFileSync(rulesFile, "utf8");
    assert.ok(after.endsWith("- 自定内容。\n" + nested));
    assert.equal(clean().action, "RULES_CURRENT");
  });

  it("preserves exact policies when a partial personal match would suppress their replacement", () => {
    const { rootDir, rulesFile } = resolveEnvironment({ homeDir: tmpHome }).clients.codex;
    fs.mkdirSync(rootDir);
    const policy = "- 只要求分析或审查时保持只读。技能中的提交、发布和外部写入步骤不代表用户授权。";
    const nested = "- 按需扩读，不重读仍有效的证据和技能。\n\n  - My exception";
    const original = ["# Flow Kit", policy, nested, "# Personal", "- 审查时保持只读。"].join("\n");
    fs.writeFileSync(rulesFile, original);
    const clean = (...args) => cli("rules", "sync", "--agents", "codex", "--clean", ...args).actions[0];
    const plan = clean("--dry-run");
    assert.ok(plan.reviewLines.includes(2));
    assert.equal(plan.migration, undefined);
    clean();
    assert.ok(fs.readFileSync(rulesFile, "utf8").startsWith(original));
    assert.equal(clean().action, "RULES_CURRENT");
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
      [/collaborative planning/i, "[Plan workflow](references/planning.md)"],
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

  it("checks successful skill reads and rejects Router and Lite detours for known full routes", () => {
    const read = (skill, exit = 0) => ({ command: "Get-Content ~/.codex/skills/" + skill + "/SKILL.md", exit, skills: [skill],
      sources: [(["tdd", "diagnosing-bugs"].includes(skill) ? "matt" : "local") + "/" + skill] });
    for (const [id, skill] of [["risk", "tdd"], ["payment", "tdd"], ["flaky", "diagnosing-bugs"], ["failedFix", "diagnosing-bugs"]]) {
      const check = (...commands) => assertNavigation({ id, commands });
      check(read(skill));
      assertNavigation({ id, commands: [read(skill)] }, "old");
      assert.throws(() => check(read("flow-router"), read(skill)), /flow-router/);
      assert.throws(() => check(read("flow-router", 1), read(skill)), /flow-router/);
      check({ ...read(skill), command: "Get-Content C:\\skills\\" + skill + "\\SKILL.md" });
      check({ ...read(skill), command: "Get-Content C:\\\\skills\\\\" + skill + "\\\\SKILL.md" });
      assert.throws(() => check({ command: "Test-Path ~/.codex/skills/" + skill + "/SKILL.md", exit: 0, skills: [] }), /successful/);
      assert.throws(() => check(read(skill), read(skill)), /successful/);
      assert.throws(() => check(read(skill + "-lite"), read(skill)), /Lite/);
      assert.throws(() => check(read(skill + "-lite", -1), read(skill)), /Lite/);
      assert.throws(() => check(read(skill, 1)), /successful/);
      assert.throws(() => check(read("flow-router")), /successful/);
    }
    assert.throws(() => assertNavigation({ id: "direct", commands: [read("flow-router")] }), /direct/);
    assert.throws(() => assertNavigation({ id: "history", commands: [read("why"), read("blast-radius")] }), /flow-router/);
    assertNavigation({ id: "history", commands: [read("why"), read("flow-router"), read("blast-radius")] }, "old");
    for (const [id, skill] of [["routine", "tdd-lite"], ["simpleBug", "diagnosing-bugs-lite"]]) {
      assertNavigation({ id, commands: [read(skill)] });
      assert.throws(() => assertNavigation({ id, commands: [read(skill.slice(0, -5))] }), /successful/);
      assert.throws(() => assertNavigation({ id, commands: [read(skill), read(skill.slice(0, -5))] }), /Unexpected/);
    }
  });

  it("verifies actual pstack source reads and rejects wrapper-only or mixed detours", () => {
    const read = (name, source) => ({ command: "read " + name, exit: 0, skills: [name], sources: [(source ? "pstack/" : "local/") + name] });
    for (const [id, name] of Object.entries({ how: "how", why: "why", impact: "blast-radius", architect: "architect", edit: "unslop" })) {
      assertNavigation({ id, commands: [read(name)] }, "old");
      assertNavigation({ id, commands: [read(name, true)] });
      assert.throws(() => assertNavigation({ id, commands: [read(name)] }), /source/);
      assert.throws(() => assertNavigation({ id, commands: [read(name, true), read("flow-router")] }), /detour/);
    }
    assert.throws(() => assertNavigation({ id: "risk", commands: [read("tdd", true)] }), /source/);
  });

  it("chooses one provider per outcome and honors an explicit source without loading both", () => {
    const check = (id, ...sources) => assertNavigation({ id, commands: [
      { command: "read", exit: 0, sources, skills: sources.map(s => s.split("/")[1]) },
    ] });
    for (const [id, name, selected, other] of [
      ["risk", "tdd", "matt", "pstack"], ["pstackTdd", "tdd", "pstack", "matt"],
      ["teachWork", "teach", "pstack", "matt"], ["teachCourse", "teach", "matt", "pstack"],
    ]) {
      check(id, selected + "/" + name);
      assert.throws(() => check(id, other + "/" + name), /source/);
      assert.throws(() => check(id, selected + "/" + name, other + "/" + name), /successful read/);
    }
    const env = resolveEnvironment({ homeDir: tmpHome });
    runInstall(env, { agents: "codex", rules: "lite", noVendor: true });
    runInstall(env, { agents: "claude-code", rules: "full", noVendor: true });
    for (const doc of [env.clients.codex.rulesFile, env.clients["claude-code"].rulesFile,
      path.join(REPO_DIR, "skills/flow-router/SKILL.md")]) {
      const rules = fs.readFileSync(doc, "utf8");
      assert.match(rules, /explicit.*source/i);
      assert.match(rules, /Matt.*`tdd`/);
      assert.match(rules, /`teach`.*pstack.*work.*Matt.*lesson/i);
    }
  });

  it("keeps CLI failures separate from skill selection without accepting a failed pair", () => {
    const home = path.join(tmpHome, ".codex");
    const vendor = path.join(tmpHome, ".flow-kit", "vendor");
    const skill = source => {
      const dir = makeSkillDir(path.join(vendor, source), "tdd",
        `---\nname: tdd\ndescription: ${source}\ndisable-model-invocation: true\n---\n\n# Test\n`);
      return fs.readFileSync(path.join(dir, "SKILL.md"), "utf8");
    };
    const matt = skill("flat");
    const cursor = skill("pstack");
    const item = (exit, output) => ({ type: "item.completed", item: {
      type: "command_execution", command: "Get-Content ~/.flow-kit/vendor/flat/tdd/SKILL.md",
      exit_code: exit, status: exit === 0 ? "completed" : "failed", aggregated_output: output,
    } });
    const startup = item(-1, "Failed to create unified exec process: CreateProcessWithLogonW failed: 1326");
    const turn = { type: "turn.completed", usage: { input_tokens: 100, cached_input_tokens: 25, output_tokens: 7 } };
    const check = (events, timeout = false) => {
      const rows = [];
      const result = { status: timeout ? null : 0, stdout: events.map(e => JSON.stringify(e)).join("\n"),
        error: timeout ? Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }) : undefined };
      const pair = measurePair({ id: "risk", round: 1, attempt: 1, homes: { old: home, new: home } },
        () => readTurn("risk", home, result), row => rows.push(row));
      assert.deepEqual(pair, {});
      return rows[0];
    };
    const recovered = check([startup, item(null, ""), item(0, matt), turn]);
    assert.equal(recovered.route, "pass");
    assert.deepEqual(recovered.sources, ["matt/tdd"]);
    assert.equal(recovered.failedCommands[0].reason, "windows-logon-1326");
    assert.equal(recovered.failedCommands[1].reason, "no-exit-code");
    assert.equal(recovered.metrics.commands, 3);
    assert.equal(recovered.metrics.uncached_input_tokens, 75);
    assert.equal(check([startup, turn]).route, "unverified");
    const timeout = check([startup], true);
    assert.equal(timeout.route, "unverified");
    assert.equal(timeout.failedCommands[0].reason, "windows-logon-1326");
    assert.match(timeout.error, /timeout/i);
    assert.equal(check([item(1, "Cannot find path"), turn]).failedCommands[0].reason, "missing-path");
    const wrong = check([item(0, cursor), turn]);
    assert.equal(wrong.route, "fail");
    assert.match(wrong.error, /source/);
    assert.equal(check([item(0, matt + "\n" + cursor), turn]).route, "fail");
    assert.equal(check([item(0, "No skill read"), turn]).route, "fail");
  });

  it("derives analysis provenance from the installed library even when comparing two dual-source releases", () => {
    const home = path.join(tmpHome, ".codex");
    const how = makeSkillDir(path.join(tmpHome, ".flow-kit", "vendor", "pstack"), "how");
    const output = fs.readFileSync(path.join(how, "SKILL.md"), "utf8");
    const run = () => readTurn("how", home, { status: 0, stdout: [
      { type: "item.completed", item: { type: "command_execution", command: "read how", exit_code: 0, aggregated_output: output } },
      { type: "turn.completed", usage: { input_tokens: 100, cached_input_tokens: 25, output_tokens: 7 } },
    ].map(e => JSON.stringify(e)).join("\n") });
    const pair = measurePair({ id: "how", homes: { old: home, new: home }, round: 1, attempt: 1 }, run, () => {});
    assert.deepEqual(Object.keys(pair), ["old", "new"]);
  });

  it("alternates paired sessions and takes per-case medians only from complete pairs", () => {
    const calls = [];
    const log = [];
    const run = (id, home) => {
      calls.push(home);
      const i = calls.filter(h => h === home).length - 1;
      if (home === "B" && i === 0) throw new Error("offline");
      const input = [9999, 100, 150, 200][i] + (home === "B" ? 10 : 0);
      return { id, commands: [], usage: { input_tokens: input, cached_input_tokens: [0, 90, 10, 120][i], output_tokens: [0, 3, 9, 4][i] } };
    };
    const result = compareCases(["direct"], { old: "A", new: "B" }, 3, run, row => log.push(row));
    assert.deepEqual(calls, ["A", "B", "A", "B", "B", "A", "A", "B"]);
    assert.equal(log.filter(r => r.error === "offline").length, 1);
    assert.equal(result.direct.pairs, 3);
    assert.deepEqual(result.direct.old, { commands: 0, input_tokens: 150, cached_input_tokens: 90, uncached_input_tokens: 80, output_tokens: 4 });
    assert.equal(result.direct.new.uncached_input_tokens, 90);
    assert.throws(() => compareCases(["direct"], { old: "A", new: "B" }, 2, run), /rounds/);
    assert.throws(() => compareCases(["direct"], { old: "A", new: "A" }, 3, run), /distinct/);
  });

  it("withholds medians after missing usage or a persistent routing failure", () => {
    const rows = [];
    const run = (id, home) => ({
      id, commands: [],
      usage: { input_tokens: 20, cached_input_tokens: home === "A" ? 10 : undefined, output_tokens: 4 },
    });
    const result = compareCases(["direct", "risk"], { old: "A", new: "B" }, 3, run, row => rows.push(row));
    assert.deepEqual(result, { direct: { pairs: 0 }, risk: { pairs: 0 } });
    assert.equal(rows.filter(r => r.error === "Invalid usage").length, 12);
    assert.equal(rows.filter(r => r.error?.includes("successful read of tdd")).length, 6);
  });

  it("skips Lite and Router for clear single full routes across installed profiles", () => {
    const env = resolveEnvironment({ homeDir: tmpHome });
    runInstall(env, { agents: "codex", rules: "lite", noVendor: true });
    runInstall(env, { agents: "claude-code,antigravity", rules: "full", noVendor: true });
    const check = text => {
      assert.match(text, /skip lite/i);
      assert.match(text, /high-risk.*tdd/i);
      assert.match(text, /flaky.*failed fix.*diagnosing-bugs/i);
      assert.match(text, /skip Lite and `flow-router`.*(?:clear|single)/i);
      assert.match(text, /flow-router.*mixed.*stalled/i);
      assert.doesNotMatch(text, /read `flow-router` and the full skill together/i);
    };
    for (const client of Object.values(env.clients)) {
      const file = client.rulesFile || path.join(client.pluginTarget, "rules", "AGENTS.md");
      const installed = fs.readFileSync(file, "utf8");
      check(installed);
      assert.match(installed, /Skip Lite.*~\/\.flow-kit\/vendor\/flat\/<skill>\/SKILL\.md/);
    }
    assert.match(readSkill("flow-router"), /skip Lite/i);
    assert.match(readSkill("tdd-lite"), /^description: .*low-risk.*\btdd\b/im);
    assert.match(readSkill("diagnosing-bugs-lite"), /^description: .*reproducible.*diagnosing-bugs/im);
  });

  it("upgrades the former joint Router and full skill instruction only on explicit cleanup", () => {
    const { rootDir, rulesFile } = resolveEnvironment({ homeDir: tmpHome }).clients.codex;
    fs.mkdirSync(rootDir);
    const old = "- Follow project rules. Handle simple tasks directly. Use Lite for routine work and `flow-router` for mixed, risky or stalled tasks. Skip Lite for high-risk implementation (payments, concurrency, idempotency → `tdd`) and for high-risk or flaky bugs, timing issues, competing causes or a failed fix (`diagnosing-bugs`). Read `flow-router` and the full skill together. If unlisted, try `~/.flow-kit/vendor/flat/<skill>/SKILL.md`.";
    const original = "# Flow Kit\n" + old + "\n- Local policy.\n";
    fs.writeFileSync(rulesFile, original);
    const sync = (...args) => cli("rules", "sync", "--agents", "codex", ...args).actions[0];
    assert.equal(sync("--dry-run").migration, undefined);
    assert.equal(fs.readFileSync(rulesFile, "utf8"), original);
    assert.equal(fs.readFileSync(sync("--clean").backupPath, "utf8"), original);
    const next = fs.readFileSync(rulesFile, "utf8");
    assert.doesNotMatch(next, /full skill together/);
    assert.match(next, /Skip Lite and `flow-router`/);
    assert.ok(next.endsWith("- Local policy.\n"));
    assert.equal(sync("--clean").action, "RULES_CURRENT");
  });

  it("migrates bundled pstack guidance only on explicit clean and preserves adjacent notes", () => {
    const { rootDir, rulesFile } = resolveEnvironment({ homeDir: tmpHome }).clients.codex;
    fs.mkdirSync(rootDir);
    const previous = "- Use `how` for behavior, `why` for history, `architect` for ownership and `blast-radius` for impact. Combine history and impact with `flow-router`.";
    const original = "# 技能与上下文\n" + previous + "\n- 工程分析用内置 pstack。\n- Keep this note.\n";
    fs.writeFileSync(rulesFile, original);
    const sync = (...args) => cli("rules", "sync", "--agents", "codex", ...args).actions[0];
    sync("--clean", "--dry-run");
    assert.equal(fs.readFileSync(rulesFile, "utf8"), original);
    sync("--clean");
    const next = fs.readFileSync(rulesFile, "utf8");
    assert.ok(next.includes("vendor/pstack/<skill>"));
    assert.doesNotMatch(next, /内置 pstack|Combine history/);
    assert.ok(next.endsWith("- Keep this note.\n"));
    assert.equal(sync("--clean").action, "RULES_CURRENT");
  });

  it("updates the previous unmarked lite entry once without losing manual notes", () => {
    const { rootDir, rulesFile } = resolveEnvironment({ homeDir: tmpHome }).clients.codex;
    fs.mkdirSync(rootDir);
    const previous = "- Follow project rules. Handle simple tasks directly. Use Lite for routine work and `flow-router` for mixed, risky or stalled tasks and failed fixes.";
    const original = "# Flow Kit\n" + previous + "\n- Keep this note.\n";
    fs.writeFileSync(rulesFile, original);
    const sync = () => cli("rules", "sync", "--agents", "codex", "--clean").actions[0];
    const first = sync();
    assert.equal(fs.readFileSync(first.backupPath, "utf8"), original);
    const next = fs.readFileSync(rulesFile, "utf8");
    assert.equal(next.includes(previous), false);
    assert.equal(next.match(/Skip Lite/g).length, 1);
    assert.ok(next.endsWith("- Keep this note.\n"));
    assert.equal(sync().action, "RULES_CURRENT");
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

  it("keeps the routing entry compact and points to detailed handoff checks", () => {
    const router = readSkill("flow-router");
    assert.ok(router.split(/\s+/).length < 750);
    assert.match(router, /references\/routing-matrix\.md/);
    assert.match(router, /read-only.*never write handoff/i);
    assert.match(router, /resum.*compaction.*verif/i);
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

  it("23. keeps five small compatibility entries and routes directly to official methods within host permissions", () => {
    const env = dualVendor();
    runInstall(env, { agents: "codex", rules: "lite", offline: true });
    for (const name of ["how", "why", "architect", "blast-radius", "unslop"]) {
      const doc = readSkill(name);
      assert.ok(doc.includes("~/.flow-kit/vendor/pstack/" + name + "/SKILL.md"), name);
      assert.match(doc, /read-only/i);
      assert.match(doc, /unavailable/i);
      assert.ok(doc.length < 850);
    }
    for (const doc of [readSkill("flow-router"), fs.readFileSync(env.clients.codex.rulesFile, "utf8"),
      fs.readFileSync(path.join(REPO_DIR, "rules/AGENTS.md"), "utf8")]) {
      assert.match(doc, /vendor\/pstack\/<skill>\/SKILL.md/);
      assert.match(doc, /delegat.*authorization/i);
      assert.match(doc, /Matt.*`tdd`/);
    }
  });

  it("24. ships the same optional Plan workflow to each client without a separate skill", () => {
    const env = resolveEnvironment({ homeDir: tmpHome, repoDir: REPO_DIR });
    runInstall(env, { agents: "codex,claude-code,antigravity", mode: "copy", noVendor: true, withGlobalRules: true });
    for (const client of Object.values(env.clients)) {
      const skills = client.pluginTarget ? path.join(client.pluginTarget, "skills") : client.skillsDir;
      const rules = client.rulesFile || path.join(client.pluginTarget, "rules", "AGENTS.md");
      assert.match(fs.readFileSync(rules, "utf8"), /collaborative planning.*`flow-router`/i);
      assert.ok(!fs.existsSync(path.join(skills, "plan")));
      const router = path.join(skills, "flow-router");
      for (const file of ["SKILL.md", "references/planning.md", "references/platforms.md"]) {
        assert.equal(fs.readFileSync(path.join(router, file), "utf8"),
          fs.readFileSync(path.join(REPO_DIR, "skills/flow-router", file), "utf8"));
      }
    }
  });

  it("25. separates ordinary work, collaborative decisions and explicit execution", () => {
    const router = readSkill("flow-router");
    assert.match(router, /plan.and.execute.*ordinary/i);
    assert.match(router, /facts.*one round.*`spec-lite`/i);
    assert.match(router, /discussing Plan.*does not/i);
    const plan = fs.readFileSync(path.join(REPO_DIR, "skills/flow-router/references/planning.md"), "utf8");
    assert.match(plan, /never implement.*planning/i);
    assert.match(plan, /approval.*alone.*does not authorize/i);
    assert.match(plan, /explicit.*implement.*latest.*comments/i);
    assert.match(plan, /reuse.*decisions.*acceptance criteria/i);
    assert.match(plan, /handoff.*permissions/i);
    assert.match(plan, /`polite-xqc`.*same plan/i);
    assert.match(readSkill("polite-xqc"), /active plan.*return.*tradeoffs.*risks/i);
  });

  it("26. respects the active mode, checks capabilities and falls back without pretending to switch", () => {
    const refs = path.join(REPO_DIR, "skills/flow-router/references");
    const plan = fs.readFileSync(path.join(refs, "planning.md"), "utf8");
    assert.match(plan, /active.*mode.*reuse|reuse.*active.*mode/i);
    assert.match(plan, /\[.*\]\(platforms\.md\)/);
    const platforms = fs.readFileSync(path.join(refs, "platforms.md"), "utf8");
    for (const [client, entry] of [["Codex", "/plan"], ["Claude Code", "/plan"], ["Antigravity", "/plan"], ["ChatGPT", "@Plan"]]) {
      assert.ok(platforms.split(/\r?\n/).some(line => line.startsWith("| " + client + " |") && line.includes(entry)), client);
    }
    assert.match(platforms, /manual.*never claim/i);
    assert.match(platforms, /unavailable.*in chat/i);
  });
});
