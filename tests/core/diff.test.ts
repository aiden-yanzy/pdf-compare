import { describe, it, expect } from "vitest";
import { diffWords } from "../../src/core/diff";
import type { Word } from "../../src/core/types";

const W = (text: string, i: number): Word => ({
  text,
  charStart: i,
  charEnd: i + text.length,
});

describe("diffWords", () => {
  it("detects equal sequences", () => {
    const base = [W("a", 0), W("b", 1)];
    const cmp = [W("a", 0), W("b", 1)];
    const ops = diffWords(base, cmp);
    expect(ops).toHaveLength(1);
    expect(ops[0].type).toBe("equal");
  });

  it("detects insert", () => {
    const ops = diffWords([W("a", 0)], [W("a", 0), W("b", 1)]);
    const types = ops.map((o) => o.type);
    expect(types).toContain("insert");
  });

  it("detects delete", () => {
    const ops = diffWords([W("a", 0), W("b", 1)], [W("a", 0)]);
    expect(ops.map((o) => o.type)).toContain("delete");
  });

  it("detects replace (adjacent delete+insert merged)", () => {
    const ops = diffWords([W("cat", 0)], [W("dog", 0)]);
    expect(ops.map((o) => o.type)).toContain("replace");
  });

  it("assigns unique diffId to each op", () => {
    const ops = diffWords([W("a", 0)], [W("a", 0), W("b", 1)]);
    const ids = new Set(ops.map((o) => o.diffId));
    expect(ids.size).toBe(ops.length);
  });
});
