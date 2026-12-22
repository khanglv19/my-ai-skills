// Builds one plugin per source in skills.config.json, then rewrites
// .claude-plugin/marketplace.json. Plugins you create by hand under plugins/
// are kept and listed too. Every source is checked before anything changes.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const pluginsDir = path.join(root, "plugins");
const lockFile = path.join(root, "skills.lock.json");
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const writeJson = (f, data) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(data, null, 2) + "\n");
};
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

const config = readJson(path.join(root, "skills.config.json"));
const oldLock = fs.existsSync(lockFile) ? readJson(lockFile) : {};

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isSymbolicLink()) throw new Error(`Symlink not allowed: ${full}`);
    return e.isDirectory() ? listFiles(full, base) : [path.relative(base, full)];
  }).sort();
}

// Hashes names, contents and the executable bit, which scripts need.
function hashDir(dir) {
  const h = createHash("sha256");
  for (const f of listFiles(dir)) {
    const full = path.join(dir, f);
    const exec = fs.statSync(full).mode & 0o100 ? "x" : "-";
    h.update(`${f}\0${exec}\0`).update(fs.readFileSync(full)).update("\0");
  }
  return h.digest("hex");
}

function skillName(md) {
  const front = fs.readFileSync(md, "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
  return front.match(/^name:\s*["']?([a-z0-9-]+)["']?\s*$/m)?.[1];
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "skills-"));
try {
  const seen = new Map();
  const built = new Map();

  config.sources.forEach((src, i) => {
    if (!/^[\w.-]+\/[\w.-]+$/.test(src.repo)) throw new Error(`Bad repo: ${src.repo}`);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(src.plugin)) throw new Error(`Bad plugin name: ${src.plugin}`);
    if (built.has(src.plugin)) throw new Error(`Duplicate plugin: ${src.plugin}`);
    if (!oldLock[src.plugin] && fs.existsSync(path.join(pluginsDir, src.plugin))) {
      throw new Error(`plugins/${src.plugin} already exists and was not created by this script`);
    }

    const clone = path.join(tmp, `clone-${i}`);
    git("clone", "--quiet", "--depth", "1", ...(src.ref ? [`--branch=${src.ref}`] : []),
      `https://github.com/${src.repo}.git`, clone);
    const commit = git("-C", clone, "rev-parse", "HEAD");

    // "*" takes every skill in the source, including ones added later.
    const base = path.join(clone, src.path);
    const folders = src.skills === "*"
      ? fs.readdirSync(base).filter((d) => fs.existsSync(path.join(base, d, "SKILL.md")))
      : src.skills;
    if (!folders.length) throw new Error(`${src.repo}: no skills found`);

    const out = path.join(tmp, "plugins", src.plugin);
    const names = [];
    for (const folder of folders) {
      const from = path.join(base, folder);
      if (!fs.existsSync(path.join(from, "SKILL.md"))) {
        throw new Error(`${src.repo}: no skill "${folder}"`);
      }
      listFiles(from); // rejects symlinks
      const name = skillName(path.join(from, "SKILL.md"));
      if (!name) throw new Error(`${src.repo}/${folder}: missing or invalid name`);
      if (seen.has(name)) throw new Error(`"${name}" is in both ${seen.get(name)} and ${src.repo}`);
      seen.set(name, src.repo);
      names.push(name);
      fs.cpSync(from, path.join(out, "skills", name), { recursive: true });
    }

    const license = fs.readdirSync(clone).find((f) => /^licen[sc]e(\.(md|txt))?$/i.test(f));
    if (license) fs.copyFileSync(path.join(clone, license), path.join(out, "LICENSE"));
    writeJson(path.join(out, ".claude-plugin", "plugin.json"), {
      name: src.plugin,
      description: src.description,
      author: { name: src.repo.split("/")[0] },
      homepage: `https://github.com/${src.repo}`,
    });
    built.set(src.plugin, { out, repo: src.repo, commit, skills: names.sort(), hash: hashDir(out) });
  });

  const lock = {};
  for (const name of Object.keys(oldLock)) {
    if (!built.has(name)) {
      fs.rmSync(path.join(pluginsDir, name), { recursive: true, force: true });
      console.log(`removed  ${name}`);
    }
  }
  for (const [name, p] of built) {
    const to = path.join(pluginsDir, name);
    const same = oldLock[name]?.hash === p.hash && fs.existsSync(to) && hashDir(to) === p.hash;
    if (!same) {
      fs.rmSync(to, { recursive: true, force: true });
      fs.cpSync(p.out, to, { recursive: true });
    }
    lock[name] = same ? oldLock[name]
      : { repo: p.repo, commit: p.commit, hash: p.hash, skills: p.skills };
    console.log(`${same ? "current " : "updated "} ${name}: ${p.skills.join(", ")}`);
  }

  const plugins = fs.readdirSync(pluginsDir).sort()
    .map((dir) => [dir, path.join(pluginsDir, dir, ".claude-plugin", "plugin.json")])
    .filter(([, manifest]) => fs.existsSync(manifest))
    .map(([dir, manifest]) => {
      const { name, description } = readJson(manifest);
      return { name, source: `./plugins/${dir}`, description };
    });
  writeJson(path.join(root, ".claude-plugin", "marketplace.json"), {
    name: config.name,
    description: "Personal skill collection, synced automatically from GitHub",
    owner: { name: config.name },
    plugins,
  });
  writeJson(lockFile, lock);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
