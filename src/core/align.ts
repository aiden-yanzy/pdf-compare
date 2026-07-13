import type { TextItem } from "./types";

export interface PageMapping {
  basePage: number;
  comparePage: number;
  similarity: number;
  label: "match" | "added" | "removed";
}

function tokenize(text: string): string[] {
  const tokens: string[] = [];
  const cjk: string[] = [];
  let buf = "";
  for (const ch of text) {
    if (/[a-zA-Z0-9]/.test(ch)) {
      buf += ch;
    } else {
      if (buf.length > 0) {
        tokens.push(buf.toLowerCase());
        buf = "";
      }
      if (ch.trim()) cjk.push(ch);
    }
  }
  if (buf.length > 0) tokens.push(buf.toLowerCase());
  for (let i = 0; i < cjk.length - 1; i++) {
    tokens.push(cjk[i] + cjk[i + 1]);
  }
  return tokens;
}

function buildTokenSets(items: TextItem[]): Map<number, Set<string>> {
  const pages = new Map<number, Set<string>>();
  for (const item of items) {
    if (!pages.has(item.page)) pages.set(item.page, new Set<string>());
    const set = pages.get(item.page)!;
    for (const t of tokenize(item.str)) set.add(t);
  }
  return pages;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let intersection = 0;
  for (const x of a) if (b.has(x)) intersection++;
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function buildSim(
  base: Map<number, Set<string>>,
  cmp: Map<number, Set<string>>,
  n: number,
  m: number,
): number[][] {
  const sim: number[][] = [];
  for (let i = 1; i <= n; i++) {
    sim[i] = [];
    const a = base.get(i) ?? new Set<string>();
    for (let j = 1; j <= m; j++) {
      sim[i][j] = jaccard(a, cmp.get(j) ?? new Set<string>());
    }
  }
  return sim;
}

function shouldAlign(sim: number[][], n: number, m: number, threshold: number): boolean {
  let matched = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if ((sim[i]?.[j] ?? 0) >= threshold) {
        matched++;
        break;
      }
    }
  }
  return n > 0 && matched / n >= 0.4;
}

const MATCH = 2;
const MISMATCH = -2;
const GAP = -1;

function nw(
  sim: number[][],
  n: number,
  m: number,
  threshold: number,
  tolerance: number,
): PageMapping[] {
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(-Infinity));
  const back: number[][][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill([0, 0]));

  dp[0][0] = 0;
  for (let i = 1; i <= n; i++) { dp[i][0] = dp[i - 1][0] + GAP; back[i][0] = [i - 1, 0]; }
  for (let j = 1; j <= m; j++) { dp[0][j] = dp[0][j - 1] + GAP; back[0][j] = [0, j - 1]; }

  const band = tolerance + Math.abs(n - m);

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (Math.abs(i - j) > band) continue;

      const s = sim[i]?.[j] ?? 0;
      const diag = dp[i - 1][j - 1] + (s >= threshold ? MATCH : MISMATCH);
      const up = dp[i - 1][j] + GAP;
      const left = dp[i][j - 1] + GAP;

      if (diag >= up && diag >= left) {
        dp[i][j] = diag;
        back[i][j] = [i - 1, j - 1];
      } else if (up >= left) {
        dp[i][j] = up;
        back[i][j] = [i - 1, j];
      } else {
        dp[i][j] = left;
        back[i][j] = [i, j - 1];
      }
    }
  }

  const mapping: PageMapping[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const [pi, pj] = back[i]?.[j] ?? [0, 0];
    if (pi === i - 1 && pj === j - 1) {
      mapping.unshift({
        basePage: i,
        comparePage: j,
        similarity: sim[i]?.[j] ?? 0,
        label: "match",
      });
    } else if (pi === i - 1) {
      mapping.unshift({ basePage: i, comparePage: 0, similarity: 0, label: "removed" });
    } else {
      mapping.unshift({ basePage: 0, comparePage: j, similarity: 0, label: "added" });
    }
    i = pi;
    j = pj;
  }

  return mapping;
}

export function alignPages(
  baseItems: TextItem[],
  compareItems: TextItem[],
  threshold = 0.3,
  tolerance = 3,
): PageMapping[] | null {
  const baseSets = buildTokenSets(baseItems);
  const cmpSets = buildTokenSets(compareItems);
  const n = baseSets.size > 0 ? Math.max(...baseSets.keys()) : 0;
  const m = cmpSets.size > 0 ? Math.max(...cmpSets.keys()) : 0;
  if (n === 0 || m === 0) return null;

  const sim = buildSim(baseSets, cmpSets, n, m);
  if (!shouldAlign(sim, n, m, threshold)) return null;

  return nw(sim, n, m, threshold, tolerance);
}
