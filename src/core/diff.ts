import type { Word, DiffOp } from "./types";

function norm(w: string): string {
  return w.replace(/\s+/g, "").replace(/[\u00A0\u3000]/g, "");
}

export function diffWords(base: Word[], compare: Word[]): DiffOp[] {
  const n = base.length;
  const m = compare.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array(m + 1).fill(0)
  );
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        norm(base[i].text) === norm(compare[j].text)
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  type Raw = { type: "equal" | "insert" | "delete"; b?: Word; c?: Word };
  const raw: Raw[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (norm(base[i].text) === norm(compare[j].text)) {
      raw.push({ type: "equal", b: base[i], c: compare[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: "delete", b: base[i] });
      i++;
    } else {
      raw.push({ type: "insert", c: compare[j] });
      j++;
    }
  }
  while (i < n) raw.push({ type: "delete", b: base[i++] });
  while (j < m) raw.push({ type: "insert", c: compare[j++] });

  const ops: DiffOp[] = [];
  let counter = 0;
  const nextId = () => `d${counter++}`;
  let k = 0;
  while (k < raw.length) {
    const t = raw[k].type;
    if (t === "equal") {
      const b: Word[] = [];
      const c: Word[] = [];
      while (k < raw.length && raw[k].type === "equal") {
        b.push(raw[k].b!);
        c.push(raw[k].c!);
        k++;
      }
      ops.push({ type: "equal", baseWords: b, compareWords: c, diffId: nextId() });
    } else {
      const dels: Word[] = [];
      const ins: Word[] = [];
      while (
        k < raw.length &&
        (raw[k].type === "delete" || raw[k].type === "insert")
      ) {
        if (raw[k].type === "delete") dels.push(raw[k].b!);
        else ins.push(raw[k].c!);
        k++;
      }
      if (dels.length && ins.length) {
        ops.push({ type: "replace", baseWords: dels, compareWords: ins, diffId: nextId() });
      } else if (dels.length) {
        ops.push({ type: "delete", baseWords: dels, compareWords: [], diffId: nextId() });
      } else {
        ops.push({ type: "insert", baseWords: [], compareWords: ins, diffId: nextId() });
      }
    }
  }
  return ops;
}
