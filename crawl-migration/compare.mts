import { readFileSync } from "node:fs";

export type Page = { path: string; markdown: string };
export type Changes = { removed: Page[]; added: Page[] };

function words(page: Page) {
  return page.markdown.normalize().toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

// Longest common subsequence. Each row needs only the last row and its own left cell.
function similarity(a: string[], b: string[]) {
  const row = new Uint32Array(b.length + 1);
  for (const word of a) {
    let diagonal = 0;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = word === b[j - 1] ? diagonal + 1 : Math.max(row[j - 1], above);
      diagonal = above;
    }
  }
  const shared = row[b.length];
  return shared < 8 ? 0 : Math.round((200 * shared) / (a.length + b.length));
}

export function compare({ removed, added }: Changes) {
  const targets = added.map(page => ({ path: page.path, tokens: words(page) }));
  return removed.map(page => {
    const source = words(page);
    const ranked = targets
      .map(t => ({ path: t.path, score: similarity(source, t.tokens) }))
      .sort((a, b) => b.score - a.score);
    const best = ranked[0];
    const next = ranked[1]?.score ?? 0;
    const candidate = best && best.score >= 75 && best.score - next >= 10 ? best.path : null;
    return { from: page.path, candidate, score: best?.score ?? 0 };
  });
}

if (import.meta.main) {
  const file = process.argv[2];
  if (!file) throw new Error("Run node compare.mts sample.json or node compare.mts snapshot.json");
  console.log(JSON.stringify(compare(JSON.parse(readFileSync(file, "utf8")))));
}
