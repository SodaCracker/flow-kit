import { it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = path.join(root, "bin", "flow-kit.mjs");

function installation(t, base = "v0.1.3", cloneArgs = []) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flow upgrade "));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const repo = path.join(tmp, "kit");
  const home = path.join(tmp, "home");
  fs.mkdirSync(home);
  const env = { ...process.env, HOME: home, USERPROFILE: home, GIT_ALLOW_PROTOCOL: "file" };
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete env[name];
  const run = (command, args, cwd = repo) => spawnSync(command, args, { cwd, env, encoding: "utf8" });
  function ok(result) {
    assert.equal(result.status, 0, result.stderr || result.error?.message);
    return result.stdout.trim();
  }
  const revision = ok(run("git", ["rev-parse", base + "^{commit}"], root));
  const git = (...args) => ok(run("git", args));
  if (cloneArgs.includes("--depth=1")) {
    ok(run("git", ["init", "-q", repo], tmp));
    git("remote", "add", "origin", root);
    git("fetch", "--depth=1", "--no-tags", "origin", revision);
  } else {
    ok(run("git", ["clone", "--quiet", "--local", "--no-hardlinks", ...cloneArgs, root, repo], tmp));
  }
  git("checkout", "-q", "-B", "installed", revision);
  const install = (...args) => ok(run(process.execPath, ["bin/flow-kit.mjs", "install", "--no-vendor", "--json", ...args]));
  const invoke = (command, ...args) => command === "install"
    ? run(process.execPath, ["bin/flow-kit.mjs", command, ...args])
    : run(process.execPath, [cli, command, "--repo", repo, ...args]);
  const flow = (...args) => JSON.parse(ok(invoke(...args)));
  const fail = (pattern, ...args) => {
    const result = invoke(...args);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, pattern);
  };
  function useCurrentInstaller() {
    fs.cpSync(path.join(root, "bin"), path.join(repo, "bin"), { recursive: true });
    fs.copyFileSync(path.join(root, "package.json"), path.join(repo, "package.json"));
  }
  return { tmp, repo, home, git, install, flow, fail, env, useCurrentInstaller };
}

const offline = ["--to", "v0.2.0", "--offline", "--no-vendor"];

it("previews a legacy checkout from a separate CLI without changing the checkout or home", t => {
  const { repo, home, git, flow, fail } = installation(t);
  const before = fs.readdirSync(path.join(repo, ".git"));
  const plan = flow("upgrade", "--dry-run", ...offline);
  assert.equal(plan.source.before.revision, git("rev-parse", "HEAD"));
  assert.equal(plan.source.after.revision, git("rev-parse", "v0.2.0^{commit}"));
  assert.deepEqual(fs.readdirSync(path.join(repo, ".git")), before);
  assert.deepEqual(fs.readdirSync(home), []);
  fs.appendFileSync(path.join(repo, "README.md"), "local");
  fail(/clean/, "upgrade", ...offline);
  assert.equal(git("branch", "--show-current"), "installed");
});

it("selects a stable release, leaves the original branch intact and can force reinstall", t => {
  const { repo, home, git, install, flow } = installation(t);
  const old = git("rev-parse", "HEAD");
  install("--agents", "codex");
  const args = ["upgrade", "--offline", "--no-vendor"];
  const result = flow(...args);
  assert.ok(result.source.tag.startsWith("v"));
  assert.equal(git("rev-parse", "HEAD"), git("rev-parse", result.source.tag + "^{commit}"));
  assert.equal(git("rev-parse", "installed"), old);
  assert.equal(git("branch", "--show-current"), "");
  assert.ok(fs.existsSync(path.join(home, ".codex/skills/how/SKILL.md")));
  assert.equal(flow(...args).status, "CURRENT");
  const forced = flow(...args, "--force");
  assert.ok(forced.actions.some(a => a.action === "INSTALL_SKILL" && a.skill === "flow-router"));
  assert.ok(!fs.existsSync(path.join(repo, ".git/flow-kit-upgrades")));
});

it("inherits installed modes and migrates only known rules", t => {
  const { home, repo, install, flow } = installation(t);
  const codex = path.join(home, ".codex");
  const claude = path.join(home, ".claude");
  const rules = path.join(codex, "AGENTS.md");
  const edited = path.join(claude, "CLAUDE.md");
  const plugin = path.join(home, ".gemini/config/plugins/flow-kit");
  const copy = path.join(codex, "skills/flow-router");
  const link = path.join(claude, "skills/how");
  fs.mkdirSync(codex);
  fs.writeFileSync(rules, "\uFEFF个人文字\r\n");
  install("--agents", "codex,antigravity", "--mode", "copy", "--with-global-rules");
  install("--agents", "claude-code", "--mode", "link", "--with-global-rules");
  fs.writeFileSync(edited, fs.readFileSync(edited, "utf8").replace("flow-kit:start -->", "flow-kit:start -->\ncustom"));
  const old = fs.readFileSync(rules);
  const personal = fs.readFileSync(edited);
  const marker = path.join(copy, ".flow-kit-managed.json");
  const plan = flow("upgrade", "--dry-run", ...offline);
  assert.equal(plan.actions.find(a => a.path === rules).action, "UPDATE_RULES");
  assert.equal(plan.actions.find(a => a.path === edited).action, "KEEP_RULES");
  assert.deepEqual(fs.readFileSync(rules), old);
  assert.ok(!fs.existsSync(link));
  flow("upgrade", ...offline);
  assert.ok(fs.lstatSync(path.join(codex, "skills/how")).isDirectory());
  assert.equal(fs.realpathSync(link), fs.realpathSync(path.join(repo, "skills/how")));
  assert.equal(JSON.parse(fs.readFileSync(marker)).version, "0.2.0");
  assert.equal(JSON.parse(fs.readFileSync(path.join(plugin, "package.json"))).version, "0.2.0");
  assert.match(fs.readFileSync(rules, "utf8"), /^\uFEFF个人文字\r\n[\s\S]*flow-kit:full:/);
  assert.deepEqual(fs.readFileSync(edited), personal);
  assert.equal(flow("upgrade", ...offline).status, "CURRENT");
});

function vendorFiles(repo) {
  const vendor = path.join(repo, ".vendor");
  const matt = path.join(vendor, "mattpocock-skills/skills/engineering/tdd");
  const stack = path.join(vendor, "cursor-plugins/pstack/skills");
  function write(dir, text) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "SKILL.md"), text);
  }
  write(matt, "Matt");
  for (const name of ["how", "why", "architect", "blast-radius", "unslop", "tdd"]) write(path.join(stack, name), "Cursor");
  return vendor;
}

it("rebuilds independent offline indexes and reports a missing source without moving HEAD", t => {
  const { repo, home, git, flow, fail } = installation(t);
  const args = ["upgrade", "--offline", "--to", "v0.2.0"];
  fail(/matt/, ...args);
  assert.equal(git("branch", "--show-current"), "installed");
  vendorFiles(repo);
  const dest = path.join(home, ".flow-kit/vendor");
  const preview = flow(...args, "--dry-run");
  assert.equal(preview.vendors.pstack.skillsCount, 6);
  assert.ok(!fs.existsSync(dest));
  flow(...args);
  assert.equal(fs.readFileSync(path.join(dest, "flat/tdd/SKILL.md"), "utf8"), "Matt");
  assert.equal(fs.readFileSync(path.join(dest, "pstack/tdd/SKILL.md"), "utf8"), "Cursor");
});

it("reinstalls current links only with --force and keeps copies unless a mode is specified", t => {
  const { home, install, flow, useCurrentInstaller } = installation(t, "v0.2.0");
  install("--agents", "codex,antigravity");
  install("--agents", "claude-code", "--mode", "copy");
  useCurrentInstaller();
  const args = ["install", "--no-vendor", "--agents", "codex,antigravity,claude-code"];
  const dest = path.join(home, ".claude/skills/flow-router");
  const marker = path.join(dest, ".flow-kit-managed.json");
  const original = fs.readFileSync(marker);
  const preview = flow(...args, "--force", "--dry-run");
  assert.ok(!preview.actions.some(a => a.action === "ALREADY_CURRENT"));
  assert.deepEqual(fs.readFileSync(marker), original);
  const result = flow(...args, "--force");
  assert.ok(result.actions.some(a => a.action === "INSTALL_PLUGIN"));
  assert.ok(fs.lstatSync(dest).isDirectory());
  assert.equal(JSON.parse(fs.readFileSync(marker)).version, JSON.parse(fs.readFileSync(path.join(root, "package.json"))).version);
  flow(...args, "--force", "--mode", "link");
  assert.ok(fs.lstatSync(dest).isSymbolicLink());
});

it("checks remote tags without writing, protects conflicts and retries an incomplete install with --force", t => {
  const { home, repo, git, install, flow, fail } = installation(t);
  install("--agents", "codex");
  const dest = path.join(home, ".codex/skills/how");
  fs.mkdirSync(dest);
  fs.writeFileSync(path.join(dest, "personal"), "keep");
  const args = ["upgrade", "--no-vendor", "--to", "v0.2.0"];
  fail(/Conflict/, ...args);
  const before = git("rev-parse", "HEAD");
  const preview = flow(...args, "--force", "--dry-run");
  assert.ok(preview.actions.some(a => a.action === "ARCHIVE_COLLISION" && a.path === dest));
  assert.equal(git("rev-parse", "HEAD"), before);
  const result = flow(...args, "--force");
  assert.equal(result.status, "UPGRADED");
  assert.equal(fs.readFileSync(path.join(result.backupDir, "codex/how/personal"), "utf8"), "keep");
  assert.equal(git("rev-parse", "HEAD"), git("rev-parse", "v0.2.0^{commit}"));
  fs.unlinkSync(dest);
  assert.equal(flow(...args, "--force").status, "REINSTALLED");
  assert.equal(fs.realpathSync(dest), fs.realpathSync(path.join(repo, "skills/how")));
  fail(/downgrade/, "upgrade", "--offline", "--to", "v0.1.3", "--force");
});

it("never writes through a redirected skills directory, even with --force", t => {
  const { tmp, home, git, install, fail } = installation(t);
  install("--agents", "codex");
  const skills = path.join(home, ".codex/skills");
  const outside = path.join(tmp, "other");
  fs.renameSync(skills, outside);
  fs.symlinkSync(outside, skills, process.platform === "win32" ? "junction" : "dir");
  fail(/link/i, "upgrade", "--force", ...offline);
  assert.equal(git("branch", "--show-current"), "installed");
  assert.ok(!fs.existsSync(path.join(outside, "how")));
});

it("reports both missing upstream clones as partial and retries offline after caches are provided", t => {
  const { repo, git, install, flow, fail } = installation(t);
  install("--agents", "codex");
  const args = ["upgrade", "--to", "v0.2.0"];
  fail(/PARTIAL/, ...args);
  assert.equal(git("rev-parse", "HEAD"), git("rev-parse", "v0.2.0^{commit}"));
  vendorFiles(repo);
  const result = flow(...args, "--force", "--offline");
  assert.equal(result.vendors.matt.status, "READY_OFFLINE");
  assert.equal(result.vendors.pstack.status, "READY_OFFLINE");
});

it("protects edits in a managed copy before switching and leaves personal rules alone on forced retry", t => {
  const { home, git, install, flow, fail } = installation(t);
  install("--agents", "codex", "--mode", "copy");
  const rules = path.join(home, ".codex/AGENTS.md");
  const file = path.join(home, ".codex/skills/flow-router/SKILL.md");
  fs.writeFileSync(rules, "personal\r\n");
  fs.appendFileSync(file, "local edit");
  fail(/copy.*--force/i, "upgrade", ...offline);
  assert.equal(git("branch", "--show-current"), "installed");
  assert.match(fs.readFileSync(file, "utf8"), /local edit$/);
  flow("upgrade", "--force", ...offline);
  assert.doesNotMatch(fs.readFileSync(file, "utf8"), /local edit$/);
  assert.equal(fs.readFileSync(rules, "utf8"), "personal\r\n");
});

if (process.env.FLOW_KIT_TEST_VENDOR_CACHE) {
  it("preserves both Git revisions and separates the two real tdd skills", t => {
    const { repo, home, git, install, flow } = installation(t);
    install("--agents", "codex");
    const heads = {};
    for (const [id, name] of [["matt", "mattpocock-skills"], ["pstack", "cursor-plugins"]]) {
      const dir = path.join(repo, ".vendor", name);
      fs.cpSync(path.join(process.env.FLOW_KIT_TEST_VENDOR_CACHE, name), dir, { recursive: true, verbatimSymlinks: true });
      heads[id] = git("-C", dir, "rev-parse", "HEAD");
    }
    const result = flow("upgrade", "--to", "v0.2.0", "--offline");
    assert.equal(result.vendors.matt.revision, heads.matt);
    assert.equal(result.vendors.pstack.revision, heads.pstack);
    const file = name => fs.realpathSync(path.join(home, ".flow-kit/vendor", name, "tdd/SKILL.md"));
    assert.ok(file("flat").startsWith(path.join(repo, ".vendor/mattpocock-skills") + path.sep));
    assert.ok(file("pstack").startsWith(path.join(repo, ".vendor/cursor-plugins/pstack") + path.sep));
  });
}

it("checks the entire force install source before replacing a working copy or plugin", t => {
  const { repo, home, install, fail, useCurrentInstaller } = installation(t, "v0.2.0");
  install("--agents", "codex,antigravity", "--mode", "copy");
  useCurrentInstaller();
  const source = path.join(repo, "skills/why/SKILL.md");
  const plugin = path.join(home, ".gemini/config/plugins/flow-kit/.flow-kit-managed.json");
  const original = fs.readFileSync(plugin);
  const file = path.join(home, ".codex/skills/why/SKILL.md");
  const content = fs.readFileSync(file);
  const args = ["install", "--force", "--no-vendor", "--agents", "antigravity,codex"];
  fs.unlinkSync(source);
  fail(/why.*SKILL\.md/, ...args, "--dry-run");
  fail(/why.*SKILL\.md/, ...args);
  assert.deepEqual(fs.readFileSync(file), content);
  assert.deepEqual(fs.readFileSync(plugin), original);
  fs.writeFileSync(source, "");
  fail(/why.*SKILL\.md/, ...args);
  assert.deepEqual(fs.readFileSync(plugin), original);
});

it("checks vendor index and home conflicts in preview and before any checkout or forced install", t => {
  const { repo, home, git, install, fail, flow } = installation(t);
  install("--agents", "codex");
  const vendor = vendorFiles(repo);
  const args = ["upgrade", "--offline", "--to", "v0.2.0", "--force"];
  const index = path.join(vendor, "_flat/tdd");
  fs.mkdirSync(index, { recursive: true });
  const note = path.join(index, "personal");
  fs.writeFileSync(note, "keep");
  fail(/Unmanaged vendor path.*tdd/, ...args, "--dry-run");
  fail(/Unmanaged vendor path.*tdd/, ...args);
  assert.equal(fs.readFileSync(note, "utf8"), "keep");
  assert.equal(git("branch", "--show-current"), "installed");
  fs.renameSync(index, path.join(vendor, "saved"));
  const conflict = path.join(home, ".flow-kit/vendor/pstack");
  fs.mkdirSync(conflict, { recursive: true });
  fail(/Unmanaged vendor path.*pstack/, ...args, "--dry-run");
  fail(/Unmanaged vendor path.*pstack/, ...args);
  assert.equal(git("branch", "--show-current"), "installed");
  assert.deepEqual(fs.readdirSync(path.join(vendor, "_flat")), []);
  fs.rmdirSync(conflict);
  assert.equal(flow(...args).status, "UPGRADED");
});

it("checks vendor paths before install --force touches clients", t => {
  const { repo, home, install, fail, useCurrentInstaller } = installation(t, "v0.2.0");
  install("--agents", "codex", "--mode", "copy");
  useCurrentInstaller();
  const vendor = vendorFiles(repo);
  fs.mkdirSync(path.join(vendor, "_pstack/why"), { recursive: true });
  const file = path.join(home, ".codex/skills/why/SKILL.md");
  fs.writeFileSync(file, "keep");
  const args = ["install", "--force", "--agents", "codex", "--offline"];
  fail(/Unmanaged vendor path.*why/, ...args, "--dry-run");
  fail(/Unmanaged vendor path.*why/, ...args);
  assert.equal(fs.readFileSync(file, "utf8"), "keep");
});

it("accepts a legacy Antigravity vendor copy but protects edits inside it", t => {
  const { repo, home, install, git, flow, fail } = installation(t);
  vendorFiles(repo);
  install("--agents", "antigravity", "--mode", "copy");
  const plugin = path.join(home, ".gemini/config/plugins/flow-kit");
  const cached = path.join(plugin, ".vendor/mattpocock-skills/skills/engineering/tdd/SKILL.md");
  assert.equal(fs.readFileSync(cached, "utf8"), "Matt");
  assert.equal(flow("upgrade", ...offline, "--dry-run").status, "PREVIEW");
  fs.writeFileSync(cached, "personal");
  fail(/copy differs/, "upgrade", ...offline);
  assert.equal(git("branch", "--show-current"), "installed");
  fs.writeFileSync(cached, "Matt");
  assert.equal(flow("upgrade", ...offline).status, "UPGRADED");
  assert.ok(!fs.existsSync(path.join(plugin, ".vendor")));
  assert.equal(fs.readFileSync(path.join(repo, ".vendor/mattpocock-skills/skills/engineering/tdd/SKILL.md"), "utf8"), "Matt");
});

it("reports missing clients instead of claiming a forced reinstall with no actions", t => {
  const { home, install, fail } = installation(t, "v0.2.0");
  install("--agents", "antigravity");
  const plugin = path.join(home, ".gemini/config/plugins/flow-kit");
  fs.unlinkSync(plugin);
  fail(/install --force --agents/, "upgrade", "--force", "--dry-run", ...offline);
  fail(/install --force --agents/, "upgrade", "--force", ...offline);
  assert.ok(!fs.existsSync(plugin));
});

it("uses cached matching release tags without cloning or fetching again", t => {
  const { env, tmp, git, flow } = installation(t);
  env.GIT_TRACE2_EVENT = path.join(tmp, "git-events.jsonl");
  const args = ["upgrade", "--to", "v0.2.0", "--no-vendor"];
  assert.equal(flow(...args, "--dry-run").source.after.revision, git("rev-parse", "v0.2.0^{commit}"));
  assert.equal(flow(...args).status, "UPGRADED");
  assert.equal(flow(...args).status, "CURRENT");
  const commands = fs.readFileSync(env.GIT_TRACE2_EVENT, "utf8").trim().split("\n")
    .map(line => JSON.parse(line)).filter(event => event.event === "cmd_name").map(event => event.name);
  assert.ok(commands.includes("ls-remote"));
  assert.ok(!commands.includes("clone") && !commands.includes("fetch"));
});

it("previews an uncached remote release without adding the tag and fetches it on execution", t => {
  const { git, flow } = installation(t, "v0.1.3", ["--no-tags"]);
  const args = ["upgrade", "--to", "v0.2.0", "--no-vendor"];
  const preview = flow(...args, "--dry-run");
  assert.equal(git("tag", "--list", "v0.2.0"), "");
  flow(...args);
  assert.equal(git("rev-parse", "v0.2.0^{commit}"), preview.source.after.revision);
  assert.equal(git("rev-parse", "HEAD"), preview.source.after.revision);
});

it("checks required index names even before the first online vendor download", t => {
  const { repo, git, fail } = installation(t);
  const conflict = path.join(repo, ".vendor/_flat/tdd");
  fs.mkdirSync(conflict, { recursive: true });
  const args = ["upgrade", "--to", "v0.2.0"];
  fail(/Unmanaged vendor path.*tdd/, ...args, "--dry-run");
  fail(/Unmanaged vendor path.*tdd/, ...args);
  assert.equal(git("branch", "--show-current"), "installed");
  assert.deepEqual(fs.readdirSync(conflict), []);
});

it("does not replace working copies from a sparse Flow Kit checkout with missing skill sources", t => {
  const { repo, home, git, install, fail } = installation(t, "v0.2.0");
  install("--agents", "codex", "--mode", "copy");
  const file = path.join(home, ".codex/skills/flow-router/SKILL.md");
  const original = fs.readFileSync(file);
  git("sparse-checkout", "set", "--cone", "bin", "rules");
  assert.ok(!fs.existsSync(path.join(repo, "skills/flow-router")));
  assert.equal(git("status", "--porcelain"), "");
  fail(/sparse|installation source/i, "upgrade", "--force", "--dry-run", ...offline);
  fail(/sparse|installation source/i, "upgrade", "--force", ...offline);
  assert.deepEqual(fs.readFileSync(file), original);
});

// The CI change after v0.2.1 kept package.json at 0.2.1.
const afterRelease = "6ca7cfaff3dea8c668878eed70534a8e22468d76";
const sameVersion = ["upgrade", "--to", "v0.2.1", "--no-vendor"];

it("keeps the branch and reinstalls its current sources when HEAD includes the same release", t => {
  const { repo, home, git, install, flow } = installation(t, afterRelease);
  install("--agents", "antigravity", "--mode", "copy");
  const config = ".github/workflows/ci.yml";
  const copy = path.join(home, ".gemini/config/plugins/flow-kit", config);
  fs.writeFileSync(copy, "edited copy");
  for (const flags of [["--dry-run"], [], ["--offline"]]) {
    const result = flow(...sameVersion, ...flags);
    assert.equal(result.status, "CURRENT");
    assert.deepEqual(result.actions, []);
    assert.deepEqual(result.source.after, { revision: afterRelease, branch: "installed" });
    assert.equal(fs.readFileSync(copy, "utf8"), "edited copy");
  }
  const preview = flow(...sameVersion, "--force", "--dry-run");
  assert.equal(preview.source.after.revision, afterRelease);
  assert.equal(fs.readFileSync(copy, "utf8"), "edited copy");
  const result = flow(...sameVersion, "--force", "--offline");
  assert.equal(result.status, "REINSTALLED");
  assert.deepEqual(result.source.before, result.source.after);
  assert.equal(fs.readFileSync(copy, "utf8"), fs.readFileSync(path.join(repo, config), "utf8"));
  assert.match(fs.readFileSync(copy, "utf8"), /actions\/checkout@v6/);
  assert.equal(git("branch", "--show-current"), "installed");
  assert.equal(git("rev-parse", "HEAD"), afterRelease);
  assert.equal(git("status", "--porcelain"), "");
});

it("plans forced skills from HEAD even when the contained release has fewer entries", t => {
  const { home, git, install, flow } = installation(t, "87ba321");
  install("--agents", "codex", "--mode", "copy");
  const args = ["upgrade", "--offline", "--no-vendor", "--to", "v0.1.3", "--force"];
  const file = path.join(home, ".codex/skills/why/SKILL.md");
  fs.writeFileSync(file, "edited");
  const preview = flow(...args, "--dry-run");
  assert.ok(preview.actions.some(a => a.skill === "why" && a.action === "INSTALL_SKILL"));
  assert.equal(flow(...args).status, "REINSTALLED");
  assert.equal(fs.readFileSync(file, "utf8").trim().replaceAll("\r\n", "\n"), git("show", "HEAD:skills/why/SKILL.md"));
  assert.equal(git("branch", "--show-current"), "installed");
});

it("rejects a fork and a tag with the wrong package version even with force", t => {
  const { git, fail, home } = installation(t, "87ba321");
  const before = git("rev-parse", "HEAD");
  // Use existing objects in this isolated clone to model a fork before v0.1.3.
  git("replace", "961b6a9", "v0.1.3^");
  assert.equal(git("merge-base", "HEAD", "v0.1.3"), git("rev-parse", "v0.1.2^{commit}"));
  const args = ["upgrade", "--offline", "--no-vendor", "--force", "--to"];
  fail(/diverged|not contain/i, ...args, "v0.1.3");
  git("replace", "v0.2.1^{commit}", "v0.2.0^{commit}");
  fail(/Unexpected Flow Kit release/, ...args, "v0.2.1");
  assert.equal(git("rev-parse", "HEAD"), before);
  assert.deepEqual(fs.readdirSync(home), []);
});

it("verifies a shallow checkout online without changing its history in preview, and fails closed offline", t => {
  const { repo, git, home, fail, flow } = installation(t, "87ba321", ["--depth=1"]);
  const args = ["upgrade", "--to", "v0.1.3", "--no-vendor"];
  const before = git("rev-parse", "HEAD");
  const boundary = path.join(repo, ".git/shallow");
  const shallow = fs.readFileSync(boundary);
  assert.equal(git("tag", "--list"), "");
  fail(/tag/i, ...args, "--offline");
  const preview = flow(...args, "--dry-run");
  assert.equal(preview.status, "CURRENT");
  assert.equal(git("tag", "--list"), "");
  assert.deepEqual(fs.readFileSync(boundary), shallow);
  git("fetch", "--depth=1", "origin", "tag", "v0.1.3");
  fail(/shallow|history/i, ...args, "--offline", "--force");
  assert.equal(flow(...args).status, "CURRENT");
  assert.equal(git("branch", "--show-current"), "installed");
  assert.equal(git("rev-parse", "HEAD"), before);
  assert.deepEqual(fs.readdirSync(home), []);
});

it("recognizes a direct release parent in a shallow checkout with the tag cached offline", t => {
  const { git, flow } = installation(t, afterRelease, ["--depth=1"]);
  git("fetch", "--depth=1", "origin", "tag", "v0.2.1");
  git("remote", "remove", "origin");
  assert.equal(flow(...sameVersion, "--offline").status, "CURRENT");
  assert.equal(git("rev-parse", "HEAD"), afterRelease);
});

it("does not switch to a newer release on a different line of history", t => {
  const { git, fail } = installation(t, "v0.1.3");
  git("replace", "961b6a9", "v0.1.3^");
  fail(/diverged|not contain/i, "upgrade", ...offline, "--dry-run");
  fail(/diverged|not contain/i, "upgrade", ...offline);
  assert.equal(git("branch", "--show-current"), "installed");
});

it("upgrades a shallow older release and leaves its checkout unchanged in preview", t => {
  const { git, flow, install } = installation(t, "v0.2.0", ["--depth=1"]);
  install("--agents", "codex");
  const before = git("rev-parse", "HEAD");
  const preview = flow(...sameVersion, "--dry-run");
  assert.equal(preview.status, "PREVIEW");
  assert.equal(git("rev-parse", "HEAD"), before);
  assert.equal(git("tag", "--list"), "");
  assert.equal(flow(...sameVersion).status, "UPGRADED");
  assert.equal(git("rev-parse", "HEAD"), git("rev-parse", "v0.2.1^{commit}"));
  assert.equal(git("branch", "--show-current"), "");
  assert.equal(flow(...sameVersion, "--offline").status, "CURRENT");
});
