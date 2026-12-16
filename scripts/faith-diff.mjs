import { readFile, writeFile } from 'node:fs/promises';

const base = '/opt/cursor/artifacts/gcc-restyle';
const master = JSON.parse(await readFile(`${base}/faith-computed-master.json`, 'utf8'));
const branch = JSON.parse(await readFile(`${base}/faith-computed-branch.json`, 'utf8'));

function diffStyles(a, b, path) {
  const diffs = [];
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const key of keys) {
    if ((a?.[key] ?? null) !== (b?.[key] ?? null)) {
      diffs.push({ path, property: key, master: a?.[key] ?? null, branch: b?.[key] ?? null });
    }
  }
  return diffs;
}

const allDiffs = [];
for (const sel of Object.keys(master.elements)) {
  allDiffs.push(...diffStyles(master.elements[sel]?.styles, branch.elements[sel]?.styles, sel));
}

const outerHtmlSame =
  (master.sectionOuterHTML ?? '') === (branch.sectionOuterHTML ?? '');

const report = {
  outerHtmlIdentical: outerHtmlSame,
  computedStyleDifferences: allDiffs,
  summary:
    outerHtmlSame && allDiffs.length === 0
      ? 'IDENTICAL — no outerHTML or computed-style differences on sampled selectors.'
      : `outerHtmlIdentical=${outerHtmlSame}; ${allDiffs.length} computed property difference(s).`,
};

await writeFile(`${base}/faith-section-diff.json`, JSON.stringify(report, null, 2));
console.log(report.summary);
if (allDiffs.length) {
  console.log(JSON.stringify(allDiffs.slice(0, 30), null, 2));
}