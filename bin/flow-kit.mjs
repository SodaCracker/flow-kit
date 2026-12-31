#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { manageRules, promptRules } from "./rules.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_REPO_DIR = path.resolve(__dirname, "..");

const PSTACK_ENTRIES = ["how", "why", "architect", "blast-radius", "unslop"];

export const FLOW_KIT_SKILLS = [
  "polite-xqc",
  "spec-lite",
  "tdd-lite",
  "simplify-lite",
  "diagnosing-bugs-lite",
  "code-review-lite",
  "flow-router",
  "flow-tour",
  ...PSTACK_ENTRIES,
];

export const UPSTREAM_PROFILES = {
  lite: ["grill-me", "grilling", "prototype", "to-spec", "to-tickets"],
  dev: [
    "ask-matt",
    "code-review",
    "codebase-design",
    "diagnosing-bugs",
    "domain-modeling",
    "grill-me",
    "grill-with-docs",
    "grilling",
    "handoff",
    "implement",
    "prototype",
    "tdd",
    "to-spec",
    "to-tickets",
  ],
  full: [
    "ask-matt",
    "code-review",
    "codebase-design",
    "diagnosing-bugs",
    "domain-modeling",
    "grill-me",
    "grill-with-docs",
    "grilling",
    "handoff",
    "implement",
    "implement-spec",
    "improve-codebase-architecture",
    "prototype",
    "research",
    "retro",
    "tdd",
    "teach",
    "to-questionnaire",
    "to-spec",
    "to-tickets",
    "wait-what",
    "wayfinder",
    "wizard",
    "writing-for-agents",
  ],
};

const EXTRA_UPSTREAM_SKILLS = [
  "chief-of-staff",
  "claude-handoff",
  "git-guardrails-claude-code",
  "loop-me",
  "migrate-to-shoehorn",
  "pr",
  "resolving-merge-conflicts",
  "scaffold-exercises",
  "setup-matt-pocock-skills",
  "setup-pre-commit",
  "setup-ts-deep-modules",
  "software-factory",
  "triage",
  "writing-beats",
  "writing-fragments",
  "writing-shape",
];

export const KNOWN_UPSTREAM_SKILLS = [...new Set([...UPSTREAM_PROFILES.full, ...EXTRA_UPSTREAM_SKILLS])];

const MANAGED_MARKER = ".flow-kit-managed.json";
const DEFAULT_UPSTREAM_GIT_URL = "https://github.com/mattpocock/skills.git";

export function resolveEnvironment({
  homeDir = os.homedir(),
  workspaceDir = null,
  repoDir = DEFAULT_REPO_DIR,
  vendorDir = null,
  upstreamGitUrl = DEFAULT_UPSTREAM_GIT_URL,
  pstackGitUrl = "https://github.com/cursor/plugins.git",
} = {}) {
  const absHome = path.resolve(homeDir);
  const absRepo = path.resolve(repoDir);
  const absWorkspace = workspaceDir ? path.resolve(workspaceDir) : null;
  const absVendor = vendorDir
    ? path.resolve(vendorDir)
    : path.join(absRepo, ".vendor", "mattpocock-skills");

  const repo = path.dirname(absVendor);
  const home = path.join(absHome, ".flow-kit", "vendor");
  const vendors = {
    matt: {
      dir: absVendor, flat: path.join(repo, "_flat"),
      home: path.join(home, "mattpocock-skills"), homeFlat: path.join(home, "flat"),
      url: upstreamGitUrl, subdir: "", required: ["tdd"],
    },
    pstack: {
      dir: path.join(repo, "cursor-plugins"), flat: path.join(repo, "_pstack"),
      home: path.join(home, "cursor-plugins"), homeFlat: path.join(home, "pstack"),
      url: pstackGitUrl, subdir: "pstack", required: PSTACK_ENTRIES,
    },
  };

  return {
    vendors,
    homeDir: absHome,
    repoDir: absRepo,
    workspaceDir: absWorkspace,
    repoVendorDir: absVendor,
    repoFlatVendorDir: vendors.matt.flat,
    homeVendorDir: vendors.matt.home,
    homeFlatVendorDir: vendors.matt.homeFlat,
    upstreamGitUrl,
    backupRoot: path.join(absHome, ".flow-kit", "backups"),
    universalSkillsDir: path.join(absHome, ".agents", "skills"),
    universalLockFile: path.join(absHome, ".agents", ".skill-lock.json"),
    clients: {
      antigravity: {
        id: "antigravity",
        label: "Antigravity",
        rootDir: path.join(absHome, ".gemini", "config"),
        skillsDir: path.join(absHome, ".gemini", "config", "skills"),
        pluginsDir: path.join(absHome, ".gemini", "config", "plugins"),
        pluginTarget: path.join(absHome, ".gemini", "config", "plugins", "flow-kit"),
        rulesFile: null, // Uses plugin rules/AGENTS.md; never touch config.json
      },
      codex: {
        id: "codex",
        label: "Codex / ChatGPT",
        rootDir: path.join(absHome, ".codex"),
        skillsDir: path.join(absHome, ".codex", "skills"),
        pluginsDir: path.join(absHome, ".codex", "plugins"),
        pluginTarget: null,
        rulesFile: path.join(absHome, ".codex", "AGENTS.md"),
      },
      "claude-code": {
        id: "claude-code",
        label: "Claude Code",
        rootDir: path.join(absHome, ".claude"),
        skillsDir: path.join(absHome, ".claude", "skills"),
        pluginsDir: path.join(absHome, ".claude", "plugins"),
        pluginTarget: null,
        rulesFile: path.join(absHome, ".claude", "CLAUDE.md"),
      },
    },
  };
}

function safeLstat(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch {
    return null;
  }
}

function safeRealpath(targetPath) {
  try {
    return fs.realpathSync(targetPath);
  } catch {
    return null;
  }
}

function normalizePathForCompare(p) {
  if (!p) return "";
  const resolved = path.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function readManagedMarker(dirPath) {
  const markerPath = path.join(dirPath, MANAGED_MARKER);
  if (!fs.existsSync(markerPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(markerPath, "utf8"));
  } catch {
    return null;
  }
}

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function listSkillEntries(skillsDir) {
  const results = [];
  if (!skillsDir || !fs.existsSync(skillsDir)) return results;
  let entries;
  try {
    entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue; // ignore .system, .DS_Store, etc.
    const fullPath = path.join(skillsDir, entry.name);
    const lstat = safeLstat(fullPath);
    if (!lstat) continue;
    const isSymlink = lstat.isSymbolicLink();
    const existsTarget = fs.existsSync(fullPath);
    const realPath = existsTarget ? safeRealpath(fullPath) : null;
    const isDir = existsTarget && fs.statSync(fullPath).isDirectory();
    if (!isSymlink && !isDir) continue;
    results.push({
      name: entry.name,
      path: fullPath,
      isSymlink,
      broken: isSymlink && !existsTarget,
      realPath,
      managed: isDir ? readManagedMarker(fullPath) : null,
      hasSkillMd: isDir && fs.existsSync(path.join(fullPath, "SKILL.md")),
    });
  }
  return results;
}

function scanPluginSkills(pluginsDir) {
  const found = []; // { pluginName, pluginDir, skillName, skillPath, isSymlink, broken, realPath, managed }
  if (!pluginsDir || !fs.existsSync(pluginsDir)) return found;

  const seenSkillDirs = new Set();
  function walk(dir, depth) {
    if (depth > 5) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      if (entry.name.startsWith(".") && entry.name !== ".codex-plugin" && entry.name !== ".claude-plugin") {
        continue;
      }
      const fullPath = path.join(dir, entry.name);
      const lstat = safeLstat(fullPath);
      if (!lstat) continue;
      if (lstat.isSymbolicLink() && !fs.existsSync(fullPath)) continue;

      const isDir = fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory();
      if (!isDir) continue;

      if (entry.name === "skills") {
        const parentPluginDir = dir;
        const manifest =
          readJsonSafe(path.join(parentPluginDir, "plugin.json")) ||
          readJsonSafe(path.join(parentPluginDir, ".codex-plugin", "plugin.json")) ||
          readJsonSafe(path.join(parentPluginDir, ".claude-plugin", "plugin.json"));
        const pluginName = manifest?.name || path.basename(parentPluginDir);
        const managed = readManagedMarker(parentPluginDir);
        const realPlugin = safeRealpath(parentPluginDir);

        for (const sk of listSkillEntries(fullPath)) {
          if (seenSkillDirs.has(sk.path)) continue;
          seenSkillDirs.add(sk.path);
          found.push({
            pluginName,
            pluginDir: parentPluginDir,
            pluginRealPath: realPlugin,
            pluginManaged: managed,
            skillName: sk.name,
            skillPath: sk.path,
            isSymlink: sk.isSymlink,
            broken: sk.broken,
            realPath: sk.realPath,
          });
        }
        continue;
      }

      walk(fullPath, depth + 1);
    }
  }

  walk(pluginsDir, 0);
  return found;
}

export function parseFlowProjectConfig(workspaceDir) {
  if (!workspaceDir) return null;
  const filePath = path.join(workspaceDir, ".agents", "flow-project.md");
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/);

  const excludeUpstream = [];
  const overrides = {};
  let section = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^-+\s*excludeUpstream\s*:/i.test(trimmed) || /^excludeUpstream\s*:/i.test(trimmed)) {
      section = "excludeUpstream";
      continue;
    }
    if (/^-+\s*overrides\s*:/i.test(trimmed) || /^overrides\s*:/i.test(trimmed)) {
      section = "overrides";
      continue;
    }
    if (trimmed.startsWith("#")) {
      section = null;
      continue;
    }
    if (!trimmed) continue;

    if (section === "excludeUpstream" && trimmed.startsWith("-")) {
      const val = trimmed.replace(/^-\s*/, "").replace(/[`'"]/g, "").trim();
      if (val) excludeUpstream.push(val);
    } else if (section === "overrides" && trimmed.startsWith("-")) {
      const m = trimmed.replace(/^-\s*/, "").match(/^`?([^`:]+)`?\s*:\s*`?([^`]+)`?$/);
      if (m) overrides[m[1].trim()] = m[2].trim();
    } else if (!line.startsWith(" ") && !line.startsWith("\t") && !trimmed.startsWith("-")) {
      section = null;
    }
  }

  return { filePath, excludeUpstream, overrides };
}

function isManagedFromRepo(entry, expectedTargetDir, repoDir) {
  if (!entry) return false;
  if (entry.realPath && normalizePathForCompare(entry.realPath) === normalizePathForCompare(expectedTargetDir)) {
    return true;
  }
  if (
    entry.managed &&
    entry.managed.managedBy === "flow-kit" &&
    normalizePathForCompare(entry.managed.sourceRepo) === normalizePathForCompare(repoDir)
  ) {
    return true;
  }
  return false;
}

function findVendorSkills(vendorDir) {
  const found = [];
  if (!vendorDir) return found;
  const skillsRoot = path.join(vendorDir, "skills");
  if (!safeLstat(skillsRoot)?.isDirectory()) return found;
  for (const entry of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || entry.name === "deprecated") continue;
    const p = path.join(skillsRoot, entry.name);
    if (fs.existsSync(path.join(p, "SKILL.md"))) {
      found.push({ name: entry.name, path: p });
      continue;
    }
    // Category folder (e.g. engineering, productivity, misc, in-progress)
    for (const sub of fs.readdirSync(p, { withFileTypes: true })) {
      if (!sub.isDirectory() || sub.name.startsWith(".")) continue;
      const sp = path.join(p, sub.name);
      if (fs.existsSync(path.join(sp, "SKILL.md"))) {
        found.push({ name: sub.name, path: sp });
      }
    }
  }
  return found;
}

function vendorSkills(source, dir = source.dir) {
  const skills = findVendorSkills(path.join(dir, source.subdir));
  const names = new Set(skills.map(skill => skill.name.toLowerCase()));
  if (names.size !== skills.length || !source.required.every(name => skills.some(skill => skill.name === name))) return [];
  return skills.every(skill => {
    const file = safeLstat(path.join(skill.path, "SKILL.md"));
    return file?.isFile() && file.size > 0;
  }) ? skills : [];
}

function revision(dir) {
  if (!safeLstat(path.join(dir, ".git"))) return null;
  try {
    return git(["-C", dir, "rev-parse", "--verify", "HEAD"]);
  } catch {
    return null;
  }
}

function cachedSource(source) {
  if (!safeLstat(source.dir) && vendorSkills(source, source.home).length) {
    return { ...source, dir: source.home };
  }
  return source;
}

function vendorReport(source) {
  source = cachedSource(source);
  const skills = vendorSkills(source);
  const ready = skills.length > 0;
  return {
    ready, skillsCount: skills.length, revision: revision(source.dir),
    path: source.dir,
    flatPath: source.flat, homeLink: source.home, homeFlatLink: source.homeFlat,
    flatIndexReady: ready && skills.every(skill => {
      const file = path.join(source.homeFlat, skill.name, "SKILL.md");
      const original = path.join(skill.path, "SKILL.md");
      if (!safeLstat(file)?.isFile()) return false;
      return safeRealpath(file) === safeRealpath(original) || fs.readFileSync(file).equals(fs.readFileSync(original));
    }),
  };
}

export function getUpstreamSkillSet(env) {
  const flowKitSet = new Set(FLOW_KIT_SKILLS);
  const set = new Set(KNOWN_UPSTREAM_SKILLS);
  for (const vDir of [env.repoVendorDir, env.homeVendorDir]) {
    for (const entry of findVendorSkills(vDir)) {
      if (!flowKitSet.has(entry.name)) set.add(entry.name);
    }
  }
  return set;
}

export function runDoctor(env, opts = {}) {
  const targetAgents = resolveTargetAgents(env, opts.agents || "auto");
  const universalSkills = listSkillEntries(env.universalSkillsDir);
  const projectConfig = parseFlowProjectConfig(env.workspaceDir);
  const workspaceSkills = env.workspaceDir
    ? listSkillEntries(path.join(env.workspaceDir, ".agents", "skills"))
    : [];

  const vendors = Object.fromEntries(Object.entries(env.vendors).map(([id, source]) => [id, vendorReport(source)]));
  const vendorReady = vendors.matt.ready;
  const report = {
    repoDir: env.repoDir,
    homeDir: env.homeDir,
    workspaceDir: env.workspaceDir,
    projectConfig: projectConfig ? projectConfig.filePath : null,
    vendors,
    vendor: vendors.matt,
    clients: {},
    universalSkillsCount: universalSkills.length,
    workspaceSkills: workspaceSkills.map((s) => s.name),
    summary: {
      collisions: 0,
      duplicateShadows: 0,
      brokenLinks: 0,
      redundantLooseUpstream: 0,
      workspaceOverrides: 0,
    },
  };

  const upstreamAllSet = getUpstreamSkillSet(env);
  const upstreamDevSet = new Set(UPSTREAM_PROFILES.dev);
  const upstreamFullSet = new Set(UPSTREAM_PROFILES.full);
  const flowKitSet = new Set(FLOW_KIT_SKILLS);

  for (const clientId of Object.keys(env.clients)) {
    const client = env.clients[clientId];
    const detected = fs.existsSync(client.rootDir);
    const selected = targetAgents.includes(clientId);
    const looseSkills = listSkillEntries(client.skillsDir);
    const pluginSkills = scanPluginSkills(client.pluginsDir);

    const brokenLinks = [];
    for (const s of looseSkills) {
      if (s.broken) brokenLinks.push({ layer: "loose", name: s.name, path: s.path });
    }
    for (const p of pluginSkills) {
      if (p.broken) brokenLinks.push({ layer: "plugin", name: p.skillName, path: p.skillPath });
    }

    // Flow Kit status
    let flowKitStatus = "NOT_INSTALLED";
    let flowKitMode = null;
    const flowKitInstalledSkills = [];
    const flowKitCollisions = [];

    if (client.pluginTarget) {
      const lstat = safeLstat(client.pluginTarget);
      if (lstat) {
        const broken = lstat.isSymbolicLink() && !fs.existsSync(client.pluginTarget);
        const real = !broken ? safeRealpath(client.pluginTarget) : null;
        const managed = !broken ? readManagedMarker(client.pluginTarget) : null;
        if (broken) {
          brokenLinks.push({ layer: "plugin", name: "flow-kit", path: client.pluginTarget });
        } else if (
          (real && normalizePathForCompare(real) === normalizePathForCompare(env.repoDir)) ||
          (managed?.managedBy === "flow-kit" &&
            normalizePathForCompare(managed.sourceRepo) === normalizePathForCompare(env.repoDir))
        ) {
          flowKitMode = lstat.isSymbolicLink() ? "link" : "copy";
          const installedInPlugin = pluginSkills
            .filter((p) => normalizePathForCompare(p.pluginDir) === normalizePathForCompare(client.pluginTarget))
            .map((p) => p.skillName);
          flowKitInstalledSkills.push(...installedInPlugin);
          flowKitStatus =
            FLOW_KIT_SKILLS.every((s) => installedInPlugin.includes(s)) ? "INSTALLED" : "PARTIAL";
        } else {
          flowKitCollisions.push({ name: "flow-kit", path: client.pluginTarget, reason: "UNMANAGED_PLUGIN_DIR" });
        }
      }
      // Also check loose skills shadowing flow-kit
      for (const s of looseSkills) {
        if (flowKitSet.has(s.name)) {
          flowKitCollisions.push({
            name: s.name,
            path: s.path,
            reason: s.broken ? "BROKEN_LINK" : "LOOSE_SHADOW_OVER_PLUGIN",
          });
        }
      }
    } else {
      for (const sk of FLOW_KIT_SKILLS) {
        const entry = looseSkills.find((s) => s.name === sk);
        if (!entry) continue;
        const expected = path.join(env.repoDir, "skills", sk);
        if (isManagedFromRepo(entry, expected, env.repoDir)) {
          flowKitInstalledSkills.push(sk);
          if (!flowKitMode) flowKitMode = entry.isSymlink ? "link" : "copy";
        } else {
          flowKitCollisions.push({
            name: sk,
            path: entry.path,
            reason: entry.broken ? "BROKEN_LINK" : "COLLISION_UNMANAGED",
          });
        }
      }
      if (flowKitInstalledSkills.length === FLOW_KIT_SKILLS.length) {
        flowKitStatus = "INSTALLED";
      } else if (flowKitInstalledSkills.length > 0) {
        flowKitStatus = "PARTIAL";
      }
    }

    // Cross-layer duplicate shadows across loose skills & plugins
    const byName = new Map();
    for (const s of looseSkills) {
      if (s.broken) continue;
      if (!byName.has(s.name)) byName.set(s.name, []);
      byName.get(s.name).push({ layer: "loose", source: s.path });
    }
    for (const p of pluginSkills) {
      if (p.broken) continue;
      if (!byName.has(p.skillName)) byName.set(p.skillName, []);
      byName.get(p.skillName).push({ layer: `plugin:${p.pluginName}`, source: p.skillPath });
    }
    const duplicateShadows = [];
    for (const [name, locs] of byName.entries()) {
      if (locs.length > 1) {
        duplicateShadows.push({ name, locations: locs });
      }
    }

    // Upstream mattpocock/skills coverage
    const mpPluginHits = pluginSkills.filter(
      (p) => p.pluginName === "mattpocock-skills" || p.pluginDir.includes("mattpocock-skills")
    );
    const mpLooseHits = looseSkills.filter((s) => !s.broken && !flowKitSet.has(s.name) && upstreamAllSet.has(s.name));
    let upstreamCoverage = "MISSING";
    if (vendorReady) {
      if (mpLooseHits.length > 0) {
        upstreamCoverage = "VENDOR_AND_REDUNDANT_LOOSE";
      } else if (mpPluginHits.length > 0) {
        upstreamCoverage = "VENDOR_AND_NATIVE_PLUGIN";
      } else {
        upstreamCoverage = "VENDOR_TIER2_READY";
      }
    } else if (mpPluginHits.length > 0 && mpLooseHits.length > 0) {
      upstreamCoverage = "DUPLICATED_PLUGIN_AND_LOOSE";
    } else if (mpPluginHits.length > 0) {
      upstreamCoverage = "NATIVE_PLUGIN";
    } else if (mpLooseHits.length > 0) {
      upstreamCoverage = "LOOSE_SKILLS";
    }

    const devCount = new Set([
      ...(vendorReady ? UPSTREAM_PROFILES.dev : []),
      ...mpPluginHits.map((p) => p.skillName).filter((n) => upstreamDevSet.has(n)),
      ...mpLooseHits.map((s) => s.name).filter((n) => upstreamDevSet.has(n)),
    ]).size;

    const fullCount = new Set([
      ...(vendorReady ? UPSTREAM_PROFILES.full : []),
      ...mpPluginHits.map((p) => p.skillName).filter((n) => upstreamFullSet.has(n)),
      ...mpLooseHits.map((s) => s.name).filter((n) => upstreamFullSet.has(n)),
    ]).size;

    // Workspace overrides
    const wsOverrides = [];
    for (const ws of workspaceSkills) {
      if (flowKitSet.has(ws.name) || upstreamAllSet.has(ws.name) || byName.has(ws.name)) {
        wsOverrides.push({
          name: ws.name,
          path: ws.path,
          shadowsFlowKit: flowKitSet.has(ws.name),
          shadowsUpstream: upstreamAllSet.has(ws.name),
        });
      }
    }

    report.summary.collisions += flowKitCollisions.length;
    report.summary.duplicateShadows += duplicateShadows.length;
    report.summary.brokenLinks += brokenLinks.length;
    if (detected) {
      report.summary.redundantLooseUpstream += mpLooseHits.length;
    }
    report.summary.workspaceOverrides = Math.max(report.summary.workspaceOverrides, wsOverrides.length);

    report.clients[clientId] = {
      id: clientId,
      label: client.label,
      detected,
      selected,
      rules: manageRules(client),
      flowKitStatus,
      flowKitMode,
      flowKitInstalledSkills,
      flowKitCollisions,
      duplicateShadows,
      brokenLinks,
      upstreamCoverage,
      upstreamPluginSkillsCount: mpPluginHits.length,
      upstreamLooseSkillsCount: mpLooseHits.length,
      redundantLooseUpstream: mpLooseHits.map((s) => s.name),
      upstreamDevCoverage: `${devCount}/${UPSTREAM_PROFILES.dev.length}`,
      upstreamFullCoverage: `${fullCount}/${UPSTREAM_PROFILES.full.length}`,
      looseSkillsTotal: looseSkills.length,
      wsOverrides,
    };
  }

  return report;
}

function resolveTargetAgents(env, agentsArg) {
  const all = Object.keys(env.clients);
  if (!agentsArg || agentsArg === "auto") {
    const detected = all.filter((id) => fs.existsSync(env.clients[id].rootDir));
    return detected.length > 0 ? detected : ["antigravity"];
  }
  const requested = agentsArg
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const id of requested) {
    if (!env.clients[id]) {
      throw new Error(`Unknown client "${id}". Supported: ${all.join(", ")}`);
    }
  }
  return [...new Set(requested)];
}

function timestampSlug() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

export function copyDirFiltered(srcDir, destDir, excludeNames = new Set([".git", ".vendor", "node_modules", "test", ".scratch", "tmp"])) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (excludeNames.has(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirFiltered(srcPath, destPath, excludeNames);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function createDirLinkOrCopy(targetDir, destDir, mode = "link", meta = {}) {
  fs.mkdirSync(path.dirname(destDir), { recursive: true });
  if (mode === "link") {
    try {
      fs.symlinkSync(targetDir, destDir, process.platform === "win32" ? "junction" : "dir");
      return "link";
    } catch (err) {
      if (err.code !== "EPERM" && err.code !== "ENOSYS") {
        throw err;
      }
      // Fall back to managed copy if symlink/junction is disallowed
    }
  }
  copyDirFiltered(targetDir, destDir);
  fs.writeFileSync(
    path.join(destDir, MANAGED_MARKER),
    JSON.stringify(
      {
        managedBy: "flow-kit",
        sourceRepo: meta.repoDir || targetDir,
        version: meta.version || "0.1.0",
        syncedAt: new Date().toISOString(),
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
  return "copy";
}

export function removeLinkOrManagedDir(destDir) {
  const st = safeLstat(destDir);
  if (!st) return false;
  if (st.isSymbolicLink()) {
    try {
      fs.unlinkSync(destDir);
    } catch (err) {
      if (err.code === "EPERM" || err.code === "EISDIR") {
        fs.rmdirSync(destDir);
      } else {
        throw err;
      }
    }
    return true;
  }
  if (fs.existsSync(path.join(destDir, MANAGED_MARKER))) {
    fs.rmSync(destDir, { recursive: true, force: true });
    return true;
  }
  throw new Error(`Refusing to delete unmanaged directory: ${destDir}`);
}

export function archiveCollision(srcPath, backupDir, meta = {}) {
  const st = safeLstat(srcPath);
  if (!st) return null;
  fs.mkdirSync(backupDir, { recursive: true });
  const destPath = path.join(backupDir, meta.name || path.basename(srcPath));

  if (st.isSymbolicLink()) {
    const linkTarget = fs.readlinkSync(srcPath);
    removeLinkOrManagedDir(srcPath);
    return { archived: false, unlinkedBrokenOrForeignLink: true, srcPath, linkTarget };
  }

  try {
    fs.renameSync(srcPath, destPath);
  } catch (err) {
    if (err.code === "EXDEV") {
      copyDirFiltered(srcPath, destPath, new Set());
      fs.rmSync(srcPath, { recursive: true, force: true });
    } else {
      throw err;
    }
  }

  const manifestPath = path.join(meta.batchDir || path.dirname(backupDir), "backup-manifest.json");
  const manifest = readJsonSafe(manifestPath) || { createdAt: new Date().toISOString(), entries: [] };
  manifest.entries.push({
    client: meta.client || "unknown",
    kind: meta.kind || "skill",
    name: meta.name || path.basename(srcPath),
    originalPath: srcPath,
    backupPath: destPath,
  });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { archived: true, srcPath, backupPath: destPath, manifestPath };
}

export function runInstall(env, opts = {}) {
  const dryRun = Boolean(opts.dryRun);
  const mode = opts.mode || "link";
  const antigravityMode = opts.antigravityMode === "auto" || !opts.antigravityMode ? mode : opts.antigravityMode;
  const targetAgents = resolveTargetAgents(env, opts.agents || "auto");
  const batchId = timestampSlug();
  const batchDir = path.join(env.backupRoot, batchId);
  const pkg = readJsonSafe(path.join(env.repoDir, "package.json")) || { version: "0.1.0" };
  const rules = opts.withGlobalRules ? "full" : opts.rules;

  const actions = [];

  for (const clientId of targetAgents) {
    const client = env.clients[clientId];

    if (clientId === "antigravity") {
      // 1. Archive/clean any colliding loose skills in ~/.gemini/config/skills/
      for (const sk of FLOW_KIT_SKILLS) {
        const loosePath = path.join(client.skillsDir, sk);
        const st = safeLstat(loosePath);
        if (!st) continue;
        if (dryRun) {
          actions.push({ client: clientId, action: "ARCHIVE_COLLISION", path: loosePath });
        } else {
          const res = archiveCollision(loosePath, path.join(batchDir, clientId), {
            batchDir,
            client: clientId,
            kind: "skill",
            name: sk,
          });
          actions.push({ client: clientId, action: "ARCHIVE_COLLISION", ...res });
        }
      }

      // 2. Install plugin directory into ~/.gemini/config/plugins/flow-kit
      const destPlugin = client.pluginTarget;
      const st = safeLstat(destPlugin);
      let needInstall = true;
      if (st) {
        const broken = st.isSymbolicLink() && !fs.existsSync(destPlugin);
        const real = !broken ? safeRealpath(destPlugin) : null;
        const managed = !broken ? readManagedMarker(destPlugin) : null;
        const isOurLink =
          st.isSymbolicLink() &&
          real &&
          normalizePathForCompare(real) === normalizePathForCompare(env.repoDir);
        const isOurCopy =
          !st.isSymbolicLink() &&
          managed?.managedBy === "flow-kit" &&
          normalizePathForCompare(managed.sourceRepo) === normalizePathForCompare(env.repoDir);

        if (isOurLink && antigravityMode === "link") {
          needInstall = false;
          actions.push({ client: clientId, action: "ALREADY_CURRENT", path: destPlugin, mode: "link" });
        } else if (broken || isOurLink || isOurCopy) {
          if (!dryRun) removeLinkOrManagedDir(destPlugin);
        } else {
          if (!dryRun) {
            archiveCollision(destPlugin, path.join(batchDir, clientId), {
              batchDir,
              client: clientId,
              kind: "plugin",
              name: "flow-kit",
            });
          } else {
            actions.push({ client: clientId, action: "ARCHIVE_COLLISION", path: destPlugin });
          }
        }
      }

      if (needInstall) {
        if (dryRun) {
          actions.push({ client: clientId, action: "INSTALL_PLUGIN", path: destPlugin, mode: antigravityMode });
        } else {
          const usedMode = createDirLinkOrCopy(env.repoDir, destPlugin, antigravityMode, {
            repoDir: env.repoDir,
            version: pkg.version,
          });
          actions.push({ client: clientId, action: "INSTALL_PLUGIN", path: destPlugin, mode: usedMode });
        }
      }
    } else {
      // codex / claude-code: per-skill links in <client>/skills/<skill>
      for (const sk of FLOW_KIT_SKILLS) {
        const srcSkill = path.join(env.repoDir, "skills", sk);
        const destSkill = path.join(client.skillsDir, sk);
        const st = safeLstat(destSkill);
        let needInstall = true;

        if (st) {
          const broken = st.isSymbolicLink() && !fs.existsSync(destSkill);
          const real = !broken ? safeRealpath(destSkill) : null;
          const managed = !broken ? readManagedMarker(destSkill) : null;
          const isOurLink =
            st.isSymbolicLink() &&
            real &&
            normalizePathForCompare(real) === normalizePathForCompare(srcSkill);
          const isOurCopy =
            !st.isSymbolicLink() &&
            managed?.managedBy === "flow-kit" &&
            normalizePathForCompare(managed.sourceRepo) === normalizePathForCompare(env.repoDir);

          if (isOurLink && mode === "link") {
            needInstall = false;
            actions.push({ client: clientId, skill: sk, action: "ALREADY_CURRENT", path: destSkill });
          } else if (broken || isOurLink || isOurCopy) {
            if (!dryRun) removeLinkOrManagedDir(destSkill);
          } else {
            if (dryRun) {
              actions.push({ client: clientId, skill: sk, action: "ARCHIVE_COLLISION", path: destSkill });
            } else {
              const res = archiveCollision(destSkill, path.join(batchDir, clientId), {
                batchDir,
                client: clientId,
                kind: "skill",
                name: sk,
              });
              actions.push({ client: clientId, skill: sk, action: "ARCHIVE_COLLISION", ...res });
            }
          }
        }

        if (needInstall) {
          if (dryRun) {
            actions.push({ client: clientId, skill: sk, action: "INSTALL_SKILL", path: destSkill, mode });
          } else {
            const usedMode = createDirLinkOrCopy(srcSkill, destSkill, mode, {
              repoDir: env.repoDir,
              version: pkg.version,
            });
            actions.push({ client: clientId, skill: sk, action: "INSTALL_SKILL", path: destSkill, mode: usedMode });
          }
        }
      }
    }

    const ruleAction = manageRules(client, { ...opts, rules, sync: opts.sync || Boolean(rules || opts.clean), batchDir });
    actions.push({ client: clientId, ...ruleAction });

    if (opts.pruneBrokenLinks) {
      for (const s of listSkillEntries(client.skillsDir)) {
        if (s.broken) {
          if (!dryRun) removeLinkOrManagedDir(s.path);
          actions.push({ client: clientId, action: "PRUNE_BROKEN_LINK", path: s.path });
        }
      }
    }
  }

  if (opts.archiveLooseUpstream && opts.purgeLooseUpstream) {
    throw new Error("Cannot pass both --archive-loose-upstream and --purge-loose-upstream");
  }

  const vendors = opts.noVendor ? null : ensureVendors(env, { ...opts, update: opts.updateVendor });

  let cleanOldResult = null;
  if (opts.archiveLooseUpstream || opts.purgeLooseUpstream) {
    cleanOldResult = runCleanOld(env, {
      mode: opts.purgeLooseUpstream ? "purge" : "archive",
      agents: opts.agents || "auto",
      purgeBackups: Boolean(opts.purgeBackups),
      force: Boolean(opts.force),
      dryRun,
    });
  }

  return {
    dryRun,
    batchId: fs.existsSync(batchDir) ? batchId : null,
    backupDir: fs.existsSync(batchDir) ? batchDir : null,
    vendors,
    vendor: vendors?.matt ?? null,
    cleanOld: cleanOldResult,
    actions,
  };
}

function syncVendorLink(env, target, dest) {
  const st = safeLstat(dest);
  if (st) {
    if (st.isSymbolicLink() && safeRealpath(dest) === safeRealpath(target)) return;
    if (!st.isSymbolicLink() && readManagedMarker(dest)?.managedBy !== "flow-kit") {
      throw new Error(`Unmanaged vendor path: ${dest}`);
    }
    removeLinkOrManagedDir(dest);
  }
  createDirLinkOrCopy(target, dest, "link", { repoDir: env.repoDir });
}

export function syncFlatVendorIndex(env, dryRun = false, source = env.vendors.matt) {
  const skills = vendorSkills(source);
  if (skills.length && !dryRun) {
    if (safeLstat(source.flat)?.isSymbolicLink()) throw new Error(`Unexpected index link: ${source.flat}`);
    fs.mkdirSync(source.flat, { recursive: true });
    const active = new Set(skills.map(skill => skill.name));
    for (const skill of skills) syncVendorLink(env, skill.path, path.join(source.flat, skill.name));
    for (const name of fs.readdirSync(source.flat)) {
      if (name.startsWith(".") || active.has(name)) continue;
      const entry = path.join(source.flat, name);
      if (safeLstat(entry)?.isSymbolicLink() || readManagedMarker(entry)?.managedBy === "flow-kit") {
        removeLinkOrManagedDir(entry);
      }
    }
    if (source.dir !== source.home) syncVendorLink(env, source.dir, source.home);
    syncVendorLink(env, source.flat, source.homeFlat);
  }
  return { flatSkillsCount: skills.length };
}

function ensureVendors(env, opts) {
  const ids = opts.upstream ? [opts.upstream] : Object.keys(env.vendors);
  return Object.fromEntries(ids.map(id => [id, ensureUpstreamVendor(env, opts, id)]));
}

function cloneVendor(source, url) {
  const parent = path.dirname(source.dir);
  fs.mkdirSync(parent, { recursive: true });
  const temp = fs.mkdtempSync(path.join(parent, ".clone-"));
  try {
    const args = ["clone", "--depth", "1"];
    if (source.subdir) args.push("--sparse", "--filter=blob:none");
    git([...args, "--", url, temp]);
    if (source.subdir) git(["-C", temp, "sparse-checkout", "set", source.subdir]);
    if (!vendorSkills(source, temp).length) throw new Error("Missing required skills or duplicate names");
    fs.renameSync(temp, source.dir);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

export function ensureUpstreamVendor(env, opts = {}, id = "matt") {
  const source = opts.offline && !opts.ref ? cachedSource(env.vendors[id]) : env.vendors[id];
  const vendorDir = source.dir;
  const skillsCount = vendorSkills(source).length;
  const result = { vendorDir, skillsCount, flatSkillsCount: 0 };
  const change = opts.ref || (opts.update && !opts.offline);
  if (!skillsCount && opts.offline && !opts.ref) {
    return { ...result, status: "SKIPPED_OFFLINE", warning: `Missing offline vendor: ${id}` };
  }
  if (opts.dryRun && (!skillsCount || change)) {
    return { ...result, status: skillsCount ? "DRY_RUN_UPDATE" : "DRY_RUN_CLONE", ref: opts.ref || "HEAD" };
  }

  const local = (...args) => git(["-C", vendorDir, ...args], opts.offline);
  const previous = revision(vendorDir);
  let switched = false;
  try {
    let status = opts.offline ? "READY_OFFLINE" : "ALREADY_PRESENT";
    if (!skillsCount) {
      if (opts.ref || safeLstat(vendorDir)) throw new Error(`Missing or invalid vendor: ${vendorDir}`);
      cloneVendor(source, id === "matt" && opts.gitUrl ? opts.gitUrl : source.url);
      status = "CLONED";
    } else if (change) {
      if (!previous || safeLstat(vendorDir).isSymbolicLink() || local("status", "--porcelain")) {
        throw new Error(`Expected a clean vendor checkout: ${vendorDir}`);
      }
      if (!opts.offline) local("fetch", "--depth", "1", "origin", opts.ref || "HEAD");
      const target = local("rev-parse", "--verify", (opts.ref || "FETCH_HEAD") + "^{commit}");
      if (target !== previous) {
        local("checkout", "--detach", target);
        switched = true;
        if (!vendorSkills(source).length) throw new Error("Missing required skills or duplicate names");
      }
      status = "UPDATED";
    }
    const index = syncFlatVendorIndex(env, opts.dryRun, source);
    return { status, vendorDir, revision: revision(vendorDir), previous, skillsCount: index.flatSkillsCount, ...index };
  } catch (error) {
    let warning = error.message;
    if (switched) {
      try {
        local("checkout", "--detach", previous);
        syncFlatVendorIndex(env, false, source);
      } catch (restore) {
        warning += ` (restore: ${restore.message})`;
      }
    }
    return { ...result, revision: revision(vendorDir), status: skillsCount ? "WARN_UPDATE_FAILED" : "WARN_CLONE_FAILED", warning };
  }
}

function git(args, offline = false) {
  const res = spawnSync("git", args, {
    encoding: "utf8", timeout: 60000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...(offline && { GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "" }) },
  });
  if (res.error || res.status !== 0) throw new Error((res.stderr || res.error?.message || "Git failed").trim());
  return res.stdout.trim();
}

export function runCleanOld(env, opts = {}) {
  const mode = opts.mode || "archive";
  if (mode !== "archive" && mode !== "purge") {
    throw new Error(`Invalid clean-old mode "${mode}". Use "archive" or "purge".`);
  }
  const dryRun = Boolean(opts.dryRun);
  const purgeBackups = Boolean(opts.purgeBackups);
  const includeUniversal = opts.includeUniversal !== false;
  const force = Boolean(opts.force);

  const vendorReady = vendorSkills(cachedSource(env.vendors.matt)).length > 0;
  if (mode === "purge" && !vendorReady && !force) {
    throw new Error(
      "Refusing to purge old loose upstream skills because .vendor/mattpocock-skills is not ready. Run 'flow-kit install' online first, or pass --force."
    );
  }

  const targetAgents = resolveTargetAgents(env, opts.agents || "auto");
  const upstreamSet = getUpstreamSkillSet(env);
  const flowKitSet = new Set(FLOW_KIT_SKILLS);
  const batchId = timestampSlug();
  const batchDir = path.join(env.backupRoot, batchId);

  const scanTargets = targetAgents.map((id) => ({
    clientId: id,
    skillsDir: env.clients[id].skillsDir,
  }));
  if (includeUniversal && fs.existsSync(env.universalSkillsDir)) {
    scanTargets.push({ clientId: "universal", skillsDir: env.universalSkillsDir });
  }

  const actions = [];
  let removedCount = 0;

  for (const { clientId, skillsDir } of scanTargets) {
    for (const entry of listSkillEntries(skillsDir)) {
      if (flowKitSet.has(entry.name) || !upstreamSet.has(entry.name)) continue;
      removedCount += 1;
      if (mode === "archive") {
        if (dryRun) {
          actions.push({ client: clientId, skill: entry.name, action: "ARCHIVE_OLD_UPSTREAM", path: entry.path });
        } else {
          const res = archiveCollision(entry.path, path.join(batchDir, `${clientId}-upstream`), {
            batchDir,
            client: clientId,
            kind: "old-upstream",
            name: entry.name,
          });
          actions.push({ client: clientId, skill: entry.name, action: "ARCHIVE_OLD_UPSTREAM", ...res });
        }
      } else {
        if (dryRun) {
          actions.push({ client: clientId, skill: entry.name, action: "PURGE_OLD_UPSTREAM", path: entry.path });
        } else {
          const st = safeLstat(entry.path);
          if (st?.isSymbolicLink()) {
            removeLinkOrManagedDir(entry.path);
          } else {
            fs.rmSync(entry.path, { recursive: true, force: true });
          }
          actions.push({ client: clientId, skill: entry.name, action: "PURGE_OLD_UPSTREAM", path: entry.path });
        }
      }
    }
  }

  if (purgeBackups && fs.existsSync(env.backupRoot)) {
    if (dryRun) {
      actions.push({ action: "PURGE_BACKUPS", path: env.backupRoot });
    } else {
      fs.rmSync(env.backupRoot, { recursive: true, force: true });
      actions.push({ action: "PURGE_BACKUPS", path: env.backupRoot });
    }
  }

  return {
    dryRun,
    mode,
    removedCount,
    backupDir: mode === "archive" && fs.existsSync(batchDir) ? batchDir : null,
    actions,
  };
}

export function runUpdate(env, opts = {}) {
  if (opts.upstream && (!Object.hasOwn(env.vendors, opts.upstream) || opts.noVendor)) {
    throw new Error("Use --upstream matt|pstack without --no-vendor");
  }
  if (opts.upstream && (opts.rules || opts.clean || opts.withGlobalRules || opts.purgeLooseUpstream || opts.archiveLooseUpstream)) {
    throw new Error("Use a separate command for client changes with --upstream");
  }
  if (opts.ref && !opts.upstream) throw new Error("Choose one --upstream for --ref");
  if (opts.ref && !/^[0-9a-f]{40}$/i.test(opts.ref)) throw new Error("Expected a full Git revision for --ref");
  const vendors = opts.noVendor ? null : ensureVendors(env, { ...opts, update: true });
  const install = opts.upstream ? null : runInstall(env, { ...opts, noVendor: true, update: true });
  return {
    dryRun: Boolean(opts.dryRun),
    vendors,
    vendor: vendors?.matt ?? null,
    install,
  };
}

export function runUninstall(env, opts = {}) {
  const batchDir = path.join(env.backupRoot, timestampSlug());
  const dryRun = Boolean(opts.dryRun);
  const targetAgents = resolveTargetAgents(env, opts.agents || "auto");
  const actions = [];

  for (const clientId of targetAgents) {
    const client = env.clients[clientId];
    if (clientId === "antigravity") {
      const destPlugin = client.pluginTarget;
      const st = safeLstat(destPlugin);
      if (st) {
        const broken = st.isSymbolicLink() && !fs.existsSync(destPlugin);
        const real = !broken ? safeRealpath(destPlugin) : null;
        const managed = !broken ? readManagedMarker(destPlugin) : null;
        const isOurs =
          broken ||
          (real && normalizePathForCompare(real) === normalizePathForCompare(env.repoDir)) ||
          (managed?.managedBy === "flow-kit");
        if (isOurs) {
          if (!dryRun) removeLinkOrManagedDir(destPlugin);
          actions.push({ client: clientId, action: "REMOVE_PLUGIN", path: destPlugin });
        }
      }
    } else {
      for (const sk of FLOW_KIT_SKILLS) {
        const destSkill = path.join(client.skillsDir, sk);
        const st = safeLstat(destSkill);
        if (!st) continue;
        const broken = st.isSymbolicLink() && !fs.existsSync(destSkill);
        const real = !broken ? safeRealpath(destSkill) : null;
        const managed = !broken ? readManagedMarker(destSkill) : null;
        const expected = path.join(env.repoDir, "skills", sk);
        const isOurs =
          broken ||
          (real && normalizePathForCompare(real) === normalizePathForCompare(expected)) ||
          (managed?.managedBy === "flow-kit");
        if (isOurs) {
          if (!dryRun) removeLinkOrManagedDir(destSkill);
          actions.push({ client: clientId, skill: sk, action: "REMOVE_SKILL", path: destSkill });
        }
      }
      if (client.rulesFile) {
        const res = manageRules(client, { remove: true, batchDir, dryRun });
        actions.push({ client: clientId, ...res });
      }
    }
  }

  if (opts.restoreBackups && fs.existsSync(env.backupRoot)) {
    const batches = fs
      .readdirSync(env.backupRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(env.backupRoot, d.name, "backup-manifest.json")))
      .map((d) => d.name)
      .sort()
      .reverse();
    const chosenId = opts.backupId || batches[0];
    if (chosenId) {
      const manifestPath = path.join(env.backupRoot, chosenId, "backup-manifest.json");
      const manifest = readJsonSafe(manifestPath);
      if (manifest?.entries) {
        for (const entry of manifest.entries) {
          if (!targetAgents.includes(entry.client)) continue;
          if (!fs.existsSync(entry.backupPath)) continue;
          if (safeLstat(entry.originalPath)) {
            actions.push({ client: entry.client, action: "RESTORE_SKIPPED_OCCUPIED", path: entry.originalPath });
            continue;
          }
          if (!dryRun) {
            fs.mkdirSync(path.dirname(entry.originalPath), { recursive: true });
            try {
              fs.renameSync(entry.backupPath, entry.originalPath);
            } catch (err) {
              if (err.code === "EXDEV") {
                copyDirFiltered(entry.backupPath, entry.originalPath, new Set());
                fs.rmSync(entry.backupPath, { recursive: true, force: true });
              } else {
                throw err;
              }
            }
          }
          actions.push({ client: entry.client, action: "RESTORE_BACKUP", path: entry.originalPath });
        }
      }
    }
  }

  return { dryRun, actions };
}

export function runSyncUpstream(env, opts = {}) {
  if (opts.offline || (opts.upstream && opts.upstream !== "matt")) {
    throw new Error("sync-upstream is online and Matt-only. Use update --upstream for vendor sources.");
  }
  const dryRun = Boolean(opts.dryRun);
  const profileName = opts.profile || "dev";
  const profileSkills = UPSTREAM_PROFILES[profileName];
  if (!profileSkills) {
    throw new Error(`Unknown upstream profile "${profileName}". Options: ${Object.keys(UPSTREAM_PROFILES).join(", ")}`);
  }

  const projectConfig = parseFlowProjectConfig(env.workspaceDir);
  const excludeList = opts.exclude
    ? opts.exclude.split(",").map((s) => s.trim()).filter(Boolean)
    : projectConfig?.excludeUpstream || [];
  const excludeSet = new Set(excludeList);
  const skillsToInstall = profileSkills.filter((s) => !excludeSet.has(s));

  const targetAgents = resolveTargetAgents(env, opts.agents || "auto");
  const doctor = runDoctor(env, { agents: targetAgents.join(","), workspaceDir: env.workspaceDir });

  const skippedClients = [];
  const installClients = [];
  const shadowCleanups = [];
  const batchId = timestampSlug();
  const batchDir = path.join(env.backupRoot, batchId);

  for (const clientId of targetAgents) {
    const info = doctor.clients[clientId];
    const hasNativePlugin = info.upstreamPluginSkillsCount > 0;

    if (hasNativePlugin) {
      skippedClients.push({
        client: clientId,
        reason: `Native mattpocock-skills plugin already active (${info.upstreamPluginSkillsCount} skills)`,
      });

      if (opts.cleanPluginShadows) {
        const mpSet = new Set(UPSTREAM_PROFILES.full);
        for (const s of listSkillEntries(env.clients[clientId].skillsDir)) {
          if (mpSet.has(s.name) && !FLOW_KIT_SKILLS.includes(s.name)) {
            if (dryRun) {
              shadowCleanups.push({ client: clientId, action: "ARCHIVE_PLUGIN_SHADOW", path: s.path });
            } else {
              const res = archiveCollision(s.path, path.join(batchDir, clientId), {
                batchDir,
                client: clientId,
                kind: "upstream-shadow",
                name: s.name,
              });
              shadowCleanups.push({ client: clientId, action: "ARCHIVE_PLUGIN_SHADOW", ...res });
            }
          }
        }
      }
    } else {
      installClients.push(clientId);
    }
  }

  const commands = [];
  if (installClients.length > 0 && skillsToInstall.length > 0) {
    const npxArgs = ["skills", "add", "mattpocock/skills", "-g", "-y", "-a", ...installClients, "-s", ...skillsToInstall];
    commands.push({ cmd: "npx", args: ["-y", ...npxArgs] });
    if (!dryRun) {
      const res = spawnSync("npx", ["-y", ...npxArgs], {
        stdio: "inherit",
        shell: process.platform === "win32",
      });
      if (res.status !== 0) {
        throw new Error(`npx skills exited with status ${res.status}`);
      }
    }
  }

  return {
    dryRun,
    profile: profileName,
    excluded: [...excludeSet],
    skillsCount: skillsToInstall.length,
    skippedClients,
    installClients,
    shadowCleanups,
    commands,
  };
}

export function runInitProject(env, opts = {}) {
  const workspaceDir = opts.workspaceDir || env.workspaceDir || process.cwd();
  const targetDir = path.join(workspaceDir, ".agents");
  const targetFile = path.join(targetDir, "flow-project.md");
  const templateFile = path.join(env.repoDir, "templates", "flow-project.example.md");

  if (fs.existsSync(targetFile) && !opts.force) {
    throw new Error(`Project slot already exists: ${targetFile} (pass --force to overwrite)`);
  }

  const actions = [];
  if (!opts.dryRun) {
    fs.mkdirSync(targetDir, { recursive: true });
    fs.copyFileSync(templateFile, targetFile);
  }
  actions.push({ action: "CREATE_FLOW_PROJECT", path: targetFile });

  if (opts.withAgentsBlock) {
    const agentsFile = path.join(workspaceDir, "AGENTS.md");
    const res = manageRules({ id: "workspace", rulesFile: agentsFile }, {
      sync: true, dryRun: opts.dryRun, batchDir: path.join(env.backupRoot, timestampSlug()),
    });
    const action = res.action === "UPDATE_RULES" ? "UPDATE_WORKSPACE_AGENTS"
      : res.action === "RULES_CURRENT" ? "AGENTS_CURRENT" : "KEEP_WORKSPACE_AGENTS";
    actions.push({ ...res, action });
  }

  return { dryRun: Boolean(opts.dryRun), workspaceDir, actions };
}

function parseCliArgs(argv) {
  const args = [...argv];
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    return { command: "help", opts: {} };
  }
  let command = args.shift();
  if (command === "rules") command += " " + args.shift();
  const opts = {
    agents: "auto",
    mode: "link",
    antigravityMode: "auto",
    dryRun: false,
    json: false,
    withGlobalRules: false,
    pruneBrokenLinks: false,
    restoreBackups: false,
    cleanPluginShadows: false,
    withAgentsBlock: false,
    force: false,
    offline: false,
    noVendor: false,
    updateVendor: false,
    archiveLooseUpstream: false,
    purgeLooseUpstream: false,
    cleanMode: null,
    purgeBackups: false,
    profile: "dev",
    exclude: null,
    backupId: null,
    workspaceDir: null,
  };

  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    switch (a) {
      case "--agents":
        opts.agents = args[++i];
        if (!opts.agents?.split(",").every(id => id.trim())) throw new Error("Expected --agents auto or a client list");
        break;
      case "--mode":
        opts.mode = args[++i];
        break;
      case "--antigravity-mode":
        opts.antigravityMode = args[++i];
        break;
      case "--dry-run":
        opts.dryRun = true;
        break;
      case "--json":
        opts.json = true;
        break;
      case "--with-global-rules":
        opts.withGlobalRules = true;
        break;
      case "--rules":
        opts.rules = args[++i];
        if (!["lite", "full", "keep"].includes(opts.rules)) throw new Error("Expected --rules lite|full|keep");
        break;
      case "--clean":
        opts.clean = true;
        break;
      case "--prune-broken-links":
        opts.pruneBrokenLinks = true;
        break;
      case "--restore-backups":
        opts.restoreBackups = true;
        break;
      case "--backup-id":
        opts.backupId = args[++i];
        break;
      case "--profile":
        opts.profile = args[++i];
        break;
      case "--exclude":
        opts.exclude = args[++i];
        break;
      case "--clean-plugin-shadows":
        opts.cleanPluginShadows = true;
        break;
      case "--workspace":
        opts.workspaceDir = args[++i];
        break;
      case "--with-agents-block":
        opts.withAgentsBlock = true;
        break;
      case "--force":
        opts.force = true;
        break;
      case "--offline":
        opts.offline = true;
        break;
      case "--upstream":
      case "--ref":
        if (command !== "update" || !args[i + 1] || args[i + 1].startsWith("-")) {
          throw new Error(`Use update ${a} <value>`);
        }
        opts[a.slice(2)] = args[++i];
        break;
      case "--no-vendor":
        opts.noVendor = true;
        break;
      case "--update-vendor":
        opts.updateVendor = true;
        break;
      case "--archive-loose-upstream":
        opts.archiveLooseUpstream = true;
        break;
      case "--purge-loose-upstream":
        opts.purgeLooseUpstream = true;
        break;
      case "--archive":
        opts.cleanMode = "archive";
        break;
      case "--purge":
        opts.cleanMode = "purge";
        break;
      case "--purge-backups":
        opts.purgeBackups = true;
        break;
      default:
        throw new Error(`Unknown flag: ${a}`);
    }
  }
  if (opts.rules && opts.withGlobalRules) throw new Error("Choose --rules or --with-global-rules");
  if (opts.clean && (!["rules sync", "install", "update"].includes(command) || opts.rules === "keep")) {
    throw new Error("Use --clean with rules sync, install or update and a writable profile");
  }
  return { command, opts };
}

function printHelp() {
  console.log(`flow-kit — Modular AI Engineering Workflow Installer & Dirty-Workspace Doctor

Usage:
  flow-kit doctor [--workspace <dir>] [--agents auto|antigravity,codex,claude-code] [--json]
  flow-kit rules check [--agents auto|...] [--json]
  flow-kit rules sync [--agents auto|...] [--rules lite|full|keep] [--clean] [--dry-run] [--json]
  flow-kit install [--agents auto|...] [--mode link|copy] [--offline] [--no-vendor] [--archive-loose-upstream|--purge-loose-upstream] [--purge-backups] [--rules lite|full|keep] [--clean] [--dry-run]
  flow-kit update [--upstream matt|pstack [--ref <40-hex-sha>]] [--agents auto|...] [--offline] [--no-vendor] [--rules lite|full|keep] [--clean] [--dry-run]
  flow-kit clean-old [--archive|--purge] [--purge-backups] [--agents auto|...] [--force] [--dry-run]
  flow-kit uninstall [--agents auto|...] [--restore-backups] [--backup-id <id>] [--dry-run]
  flow-kit sync-upstream [--profile lite|dev|full] [--agents auto|...] [--exclude <csv>] [--workspace <dir>] [--clean-plugin-shadows] [--dry-run]
  flow-kit init-project [--workspace <dir>] [--with-agents-block] [--force] [--dry-run]

Rules:
  Interactive install offers preview, lite (recommended), full, keep and clean.
  Noninteractive install keeps files by default. Update syncs existing managed blocks.
  --with-global-rules selects full for install and update.
  --clean migrates known manual instructions in place and rebuilds verified blocks (default lite).
  Use --dry-run to inspect edits and line numbers before cleaning.
  Antigravity uses plugin rules. Edited or unknown blocks are preserved.
`);
}

function printDoctorReport(report) {
  console.log(`Flow Kit Doctor`);
  console.log(`  Repo:      ${report.repoDir}`);
  console.log(`  Home:      ${report.homeDir}`);
  if (report.workspaceDir) {
    console.log(`  Workspace: ${report.workspaceDir} ${report.projectConfig ? "(flow-project.md found)" : "(no flow-project.md)"}`);
  }
  for (const [id, vendor] of Object.entries(report.vendors)) {
    const status = vendor.ready ? `READY (${vendor.skillsCount} skills, index ${vendor.flatIndexReady ? "ready" : "missing or stale"})` : "NOT_READY";
    console.log(`  ${id}: ${status} ${vendor.revision || ""} -> ${vendor.path}`);
  }
  console.log(`  Universal ~/.agents/skills: ${report.universalSkillsCount} entries`);
  console.log("");

  for (const c of Object.values(report.clients)) {
    const tag = c.detected ? "detected" : "not-found";
    console.log(`[${c.label}] (${tag}) flow-kit: ${c.flowKitStatus}${c.flowKitMode ? ` (${c.flowKitMode})` : ""}`);
    console.log(`  Upstream mattpocock/skills: ${c.upstreamCoverage} (dev ${c.upstreamDevCoverage}, full ${c.upstreamFullCoverage})`);
    const missing = c.rules.missing?.length ? ` (missing: ${c.rules.missing.join(", ")})` : "";
    console.log(`  Rules: ${c.rules.status}${missing} -> ${c.rules.path}`);
    if (c.redundantLooseUpstream.length > 0) {
      console.log(`  Redundant old loose upstream (${c.redundantLooseUpstream.length}): ${c.redundantLooseUpstream.join(", ")}`);
    }
    if (c.flowKitCollisions.length > 0) {
      console.log(`  Collisions (${c.flowKitCollisions.length}): ${c.flowKitCollisions.map((x) => `${x.name}[${x.reason}]`).join(", ")}`);
    }
    if (c.duplicateShadows.length > 0) {
      console.log(`  Duplicate shadows (${c.duplicateShadows.length}): ${c.duplicateShadows.map((x) => x.name).join(", ")}`);
    }
    if (c.brokenLinks.length > 0) {
      console.log(`  Broken links (${c.brokenLinks.length}): ${c.brokenLinks.map((x) => x.name).join(", ")}`);
    }
    if (c.wsOverrides.length > 0) {
      console.log(`  Workspace overrides (${c.wsOverrides.length}): ${c.wsOverrides.map((x) => x.name).join(", ")}`);
    }
  }
  console.log("");
  console.log(
    `Summary: collisions=${report.summary.collisions}, duplicateShadows=${report.summary.duplicateShadows}, brokenLinks=${report.summary.brokenLinks}, redundantLooseUpstream=${report.summary.redundantLooseUpstream}, workspaceOverrides=${report.summary.workspaceOverrides}`
  );
  if (report.summary.redundantLooseUpstream > 0) {
    console.log("Tip: Archive old loose upstream skills -> node bin/flow-kit.mjs clean-old --archive");
    console.log("     Purge old loose upstream directly -> node bin/flow-kit.mjs clean-old --purge");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  try {
    const { command, opts } = parseCliArgs(process.argv.slice(2));
    if (command === "help") {
      printHelp();
      process.exit(0);
    }
    const env = resolveEnvironment({ workspaceDir: opts.workspaceDir });
    let result;
    switch (command) {
      case "rules check":
      case "rules sync": {
        const batchDir = path.join(env.backupRoot, timestampSlug());
        const actions = resolveTargetAgents(env, opts.agents).map(id => ({
          client: id, ...manageRules(env.clients[id], { ...opts, sync: command === "rules sync", batchDir }),
        }));
        result = { dryRun: opts.dryRun, actions };
        console.log(JSON.stringify(result, null, 2));
        break;
      }
      case "doctor":
        result = runDoctor(env, opts);
        if (opts.json) {
          console.log(JSON.stringify(result, null, 2));
        } else {
          printDoctorReport(result);
        }
        break;
      case "install":
        if (process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY && !opts.json && !opts.dryRun &&
            !opts.rules && !opts.withGlobalRules && !opts.clean) {
          const clients = resolveTargetAgents(env, opts.agents).map(id => env.clients[id]);
          Object.assign(opts, await promptRules(clients));
        }
        result = runInstall(env, opts);
        console.log(JSON.stringify(result, null, 2));
        break;
      case "update":
        result = runUpdate(env, opts);
        if (opts.upstream && result.vendors[opts.upstream].warning) process.exitCode = 1;
        console.log(JSON.stringify(result, null, 2));
        break;
      case "clean-old":
        result = runCleanOld(env, {
          mode: opts.cleanMode || "archive",
          agents: opts.agents,
          purgeBackups: opts.purgeBackups,
          force: opts.force,
          dryRun: opts.dryRun,
        });
        console.log(JSON.stringify(result, null, 2));
        break;
      case "uninstall":
        result = runUninstall(env, opts);
        console.log(JSON.stringify(result, null, 2));
        break;
      case "sync-upstream":
        result = runSyncUpstream(env, opts);
        console.log(JSON.stringify(result, null, 2));
        break;
      case "init-project":
        result = runInitProject(env, opts);
        console.log(JSON.stringify(result, null, 2));
        break;
      default:
        throw new Error(`Unknown command "${command}"`);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}
