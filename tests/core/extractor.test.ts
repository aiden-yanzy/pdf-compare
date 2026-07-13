import { describe, it, expect } from "vitest";
import { extractFromDocument, type PdfLike } from "../../src/core/extractor";

function mockDoc(): PdfLike {
  const makePage = (str: string, pageY: number) => ({
    getViewport: () => ({ width: 600, height: 800 }),
    getTextContent: async () => ({
      items: [
        { str, transform: [1, 0, 0, 1, 10, pageY], width: 50, height: 12 },
      ],
    }),
  });
  return {
    numPages: 2,
    getPage: async (n: number) =>
      n === 1 ? makePage("甲方", 700) : makePage("乙方", 600),
  };
}

describe("extractFromDocument", () => {
  it("extracts items with 1-based page numbers", async () => {
    const items = await extractFromDocument(mockDoc());
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ str: "甲方", page: 1 });
    expect(items[1]).toMatchObject({ str: "乙方", page: 2 });
  });

  it("converts pdf y-origin (bottom-left) to top-left", async () => {
    const items = await extractFromDocument(mockDoc());
    expect(items[0].y).toBeCloseTo(800 - 700 - 12);
  });
});
