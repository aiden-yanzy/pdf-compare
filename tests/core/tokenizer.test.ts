import { describe, it, expect } from "vitest";
import { tokenize } from "../../src/core/tokenizer";

describe("tokenize", () => {
  it("splits english words with char offsets", () => {
    const words = tokenize("hello world");
    expect(words.map((w) => w.text)).toEqual(["hello", "world"]);
    expect(words[0]).toMatchObject({ charStart: 0, charEnd: 5 });
    expect(words[1]).toMatchObject({ charStart: 6, charEnd: 11 });
  });

  it("splits chinese into word segments", () => {
    const words = tokenize("甲方乙方");
    expect(words.length).toBeGreaterThanOrEqual(2);
    const joined = words.map((w) => w.text).join("");
    expect(joined).toBe("甲方乙方");
  });

  it("skips pure whitespace tokens", () => {
    const words = tokenize("a   b");
    expect(words.map((w) => w.text)).toEqual(["a", "b"]);
  });
});
