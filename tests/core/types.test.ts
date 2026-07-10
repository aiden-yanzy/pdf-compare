import { describe, it, expect } from "vitest";
import type { DiffOp } from "../../src/core/types";

describe("types", () => {
  it("DiffOp shape is usable", () => {
    const op: DiffOp = {
      type: "equal",
      baseWords: [],
      compareWords: [],
      diffId: "d0",
    };
    expect(op.type).toBe("equal");
  });
});
