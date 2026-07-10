type Reader = {
  read: () => Promise<{ done: boolean; value: unknown }>;
  releaseLock: () => void;
};
type StreamWithReader = {
  getReader: () => Reader;
  [Symbol.asyncIterator]?: unknown;
};

const proto = ReadableStream.prototype as unknown as StreamWithReader;

if (typeof proto[Symbol.asyncIterator] !== "function") {
  proto[Symbol.asyncIterator] = function (this: StreamWithReader) {
    const reader = this.getReader();
    return {
      next() {
        return reader.read() as Promise<IteratorResult<unknown>>;
      },
      return(value?: unknown) {
        reader.releaseLock();
        return Promise.resolve({ done: true, value });
      },
      [Symbol.asyncIterator]() {
        return this;
      },
    };
  };
}
