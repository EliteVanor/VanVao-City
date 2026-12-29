// Do the unit tests catch mistakes? Breaks the rules on purpose, one small thing at a time, and lists what no test noticed.
// Run: npm i --no-save acorn acorn-walk (add peer@1, or npm takes it away), then node tools/mutate.mjs js/world3d-mp-logic.js [more files] [--most 200] [--seed 1] [--wide]
// Only the tests that load the file itself are run; --wide asks the rest too about what those missed (slow, about ten seconds each).
// A break: a condition always true or false, < for <=, and for or, plus for minus, min for max, a step left out.
// Numbers in tables (prices, speeds) are left alone: they are taste, not rules.
// It works in copies of the repo in the temp folder, never in the repo itself. About half a second a break and core.
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { parse } from 'acorn';
import { ancestor } from 'acorn-walk';

const args = process.argv.slice(2);
const opt = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : Number(args.splice(i, 2)[1]); };
const most = opt('most', Infinity);
const flag = (name) => { const i = args.indexOf(`--${name}`); if (i >= 0) args.splice(i, 1); return i >= 0; };
const wide = flag('wide');
let seed = opt('seed', 1);
const dice = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const root = resolve(import.meta.dirname, '..');

const SWAP = { '<': '<=', '<=': '<', '>': '>=', '>=': '>', '===': '!==', '!==': '===', '+': '-', '-': '+', '*': '/', '/': '*', '&&': '||', '||': '&&', '??': '&&' };

/** Every break of a file: { at, end, to, line, what }. */
function breaksOf(code) {
  const out = [];
  const text = (n) => code.slice(n.start, n.end);
  const add = (from, end, to, node) => out.push({ at: from, end, to, line: code.slice(0, from).split('\n').length, what: `${code.slice(node.start, node.end).replace(/\s+/g, ' ').slice(0, 90)}  =>  ${to.replace(/\s+/g, ' ').slice(0, 60)}` });
  const inFunction = (up) => up.some((n) => /Function/.test(n.type));
  const cond = (n, up) => { if (!inFunction(up)) return; for (const to of ['true', 'false']) if (text(n) !== to) add(n.start, n.end, to, n); };
  const swap = (n, _, up) => {
    if (!SWAP[n.operator] || !inFunction(up)) return;
    if (n.operator === '+' && [n.left, n.right].some((q) => q.type === 'TemplateLiteral' || typeof q.value === 'string')) return;
    const at = code.indexOf(n.operator, n.left.end);
    out.push({ at, end: at + n.operator.length, to: SWAP[n.operator], line: code.slice(0, at).split('\n').length, what: `${text(n).replace(/\s+/g, ' ').slice(0, 90)}  =>  ${SWAP[n.operator]}` });
  };
  ancestor(parse(code, { ecmaVersion: 'latest', sourceType: 'module' }), {
    IfStatement(n, _, up) { cond(n.test, up); },
    ConditionalExpression(n, _, up) { cond(n.test, up); },
    BinaryExpression: swap,
    LogicalExpression: swap,
    MemberExpression(n, _, up) { if (inFunction(up) && /^Math\.(min|max)$/.test(text(n))) add(n.start, n.end, text(n) === 'Math.min' ? 'Math.max' : 'Math.min', up.at(-2)); },
    ExpressionStatement(n, _, up) { if (inFunction(up)) add(n.start, n.end, ';', n); },
  });
  return out;
}

const files = args.map((f) => resolve(f));
const tests = readdirSync(join(root, 'tests')).filter((f) => f.endsWith('.test.mjs'));
/** Which tests load this file, straight or through another one. The straight ones first. */
const graph = new Map();
const importsOf = (path) => {
  if (!graph.has(path)) {
    let code = ''; try { code = readFileSync(path, 'utf8'); } catch { /* a vendor file or a folder */ }
    graph.set(path, [...code.matchAll(/(?:from |import\()'(\.[^'?]+)/g)].map((m) => resolve(path, '..', m[1])));
  }
  return graph.get(path);
};
function testsOf(file) {
  const near = []; const far = [];
  for (const t of tests) {
    const start = join(root, 'tests', t); const seen = new Set([start]); const todo = [start];
    while (todo.length) for (const q of importsOf(todo.pop())) if (!seen.has(q)) { seen.add(q); todo.push(q); }
    if (importsOf(start).includes(file)) near.push(t); else if (seen.has(file)) far.push(t);
  }
  return [near, far];
}

const one = (dir, t, ms) => new Promise((done) => {
  const p = spawn(process.execPath, [join('tests', t)], { cwd: dir, stdio: 'ignore' }); // on its own: node:test sets the exit code
  const late = setTimeout(() => p.kill('SIGKILL'), ms); // a loop without end is noticed too
  p.on('exit', (c) => { clearTimeout(late); done(c === 0); });
});
/** The quick tests that noticed the most so far come first, and the first one that notices ends it. */
const took = new Map();
const wins = new Map();
const cost = (t) => (took.get(t) || 0) / (1 + (wins.get(t) || 0));
const run = async (dir, list) => {
  for (const t of [...list].sort((a, b) => cost(a) - cost(b))) if (!await one(dir, t, 2000 + 5 * (took.get(t) || 6000))) { wins.set(t, (wins.get(t) || 0) + 1); return false; }
  return true;
};
const clock = async (dir, list) => { for (const t of list) if (!took.has(t)) { const at = Date.now(); if (!await one(dir, t, 60000)) return t; took.set(t, Date.now() - at); } return null; };

const shops = Array.from({ length: cpus().length }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'mutate-'));
  for (const f of readdirSync(root)) if (!['.git', 'node_modules', 'docs'].includes(f)) cpSync(join(root, f), join(dir, f), { recursive: true });
  cpSync(join(root, 'docs'), join(dir, 'docs'), { recursive: true });
  return dir;
});

for (const file of files) {
  const code = readFileSync(file, 'utf8');
  const [near, far] = testsOf(file);
  let jobs = breaksOf(code);
  const all = jobs.length;
  if (jobs.length > most) jobs = jobs.map((j) => [dice(), j]).sort((a, b) => a[0] - b[0]).slice(0, most).map(([, j]) => j);
  const sick = await clock(shops[0], wide ? [...near, ...far] : near);
  if (sick) { console.log(`${basename(file)}: ${sick} fails without a break`); continue; }
  const missed = [];
  let next = 0;
  await Promise.all(shops.map(async (dir) => {
    const copy = join(dir, 'js', basename(file));
    while (next < jobs.length) {
      const j = jobs[next++];
      writeFileSync(copy, code.slice(0, j.at) + j.to + code.slice(j.end));
      if (await run(dir, near) && (!wide || await run(dir, far))) missed.push(j);
      if (next % 100 === 0) console.error(`${basename(file)}: ${next} of ${jobs.length}, ${missed.length} missed`);
    }
    writeFileSync(copy, code);
  }));
  console.log(`\n${basename(file)}: ${jobs.length} breaks of ${all}, ${jobs.length - missed.length} noticed (${Math.round((1 - missed.length / jobs.length) * 100)}%), ${near.length}${wide ? `+${far.length}` : ''} test files`);
  for (const j of missed.sort((a, b) => a.line - b.line)) console.log(`  ${j.line}: ${j.what}`);
}
for (const dir of shops) rmSync(dir, { recursive: true, force: true });
