import { describe, it, expect } from "vitest";
import { comparePdfs, type CompareResult } from "../../src/core/pipeline";
import type { TextItem } from "../../src/core/types";

const it1 = (str: string, page: number, x: number): TextItem => ({
  str,
  page,
  x,
  y: 100,
  width: str.length * 5,
  height: 10,
});

describe("comparePdfs", () => {
  it("returns ops, highlights and stats", () => {
    const base = [it1("甲方", 1, 0), it1("签字", 1, 20)];
    const cmp = [it1("甲方", 1, 0), it1("盖章", 1, 20)];
    const res: CompareResult = comparePdfs(base, cmp);
    expect(res.ops.length).toBeGreaterThan(0);
    expect(res.highlights.length).toBeGreaterThan(0);
    expect(res.stats.replace + res.stats.insert + res.stats.delete).toBeGreaterThan(0);
  });

  it("counts drift separately from content diffs", () => {
    const base = [it1("条款", 1, 0)];
    const cmp = [{ ...it1("条款", 2, 0) }];
    const res = comparePdfs(base, cmp);
    expect(res.stats.drift).toBe(1);
    expect(res.stats.insert).toBe(0);
    expect(res.stats.delete).toBe(0);
  });
});
