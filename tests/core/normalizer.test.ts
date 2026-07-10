import { describe, it, expect } from "vitest";
import { normalize } from "../../src/core/normalizer";
import type { TextItem } from "../../src/core/types";

const item = (str: string, page: number, x: number, y: number): TextItem => ({
  str,
  page,
  x,
  y,
  width: str.length * 5,
  height: 10,
});

describe("normalize", () => {
  it("concatenates items into continuous text", () => {
    const doc = normalize([item("甲方", 1, 0, 100), item("乙方", 1, 20, 100)]);
    expect(doc.text).toBe("甲方乙方");
  });

  it("charMap length equals text length", () => {
    const doc = normalize([item("abc", 1, 0, 100)]);
    expect(doc.charMap).toHaveLength(doc.text.length);
  });

  it("charMap points each char to its source page", () => {
    const doc = normalize([item("a", 1, 0, 100), item("b", 2, 0, 100)]);
    expect(doc.charMap[0].page).toBe(1);
    expect(doc.charMap[doc.text.length - 1].page).toBe(2);
  });
});
