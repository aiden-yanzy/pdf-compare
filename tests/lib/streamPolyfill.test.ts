import { describe, it, expect } from "vitest";

describe("streamPolyfill", () => {
  it("ensures ReadableStream has an async iterator after import", async () => {
    await import("../../src/lib/streamPolyfill");
    const proto = ReadableStream.prototype as unknown as Record<
      symbol,
      unknown
    >;
    expect(typeof proto[Symbol.asyncIterator]).toBe("function");
  });

  it("iterates a ReadableStream's chunks via for-await", async () => {
    await import("../../src/lib/streamPolyfill");
    const stream = new ReadableStream<number>({
      start(controller) {
        controller.enqueue(1);
        controller.enqueue(2);
        controller.enqueue(3);
        controller.close();
      },
    });
    const seen: number[] = [];
    for await (const chunk of stream as AsyncIterable<number>) {
      seen.push(chunk);
    }
    expect(seen).toEqual([1, 2, 3]);
  });
});
