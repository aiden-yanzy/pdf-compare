# PDF 内容对比工具 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个内容感知的 PDF 对比桌面工具，以一份 PDF 为基准，在另一份上做词级差异标记，提供并排/统一/叠加三种视图。

**Architecture:** Tauri 外壳 + React SPA。所有 PDF 逻辑在 WebView 前端用 pdf.js 完成，Rust 仅负责窗口与打包。核心逻辑（提取/归一化/diff/漂移/坐标映射）为纯 TS 模块，与 UI 解耦，可在 Node 环境单测。

**Tech Stack:** Tauri 2.x, React 18, Vite, TypeScript, Tailwind CSS, shadcn/ui, pdfjs-dist, zustand, Vitest。

---

## 文件结构

```
pdf-compare/
├── src-tauri/                    # Rust 外壳 (脚手架生成)
│   ├── src/main.rs
│   ├── Cargo.toml
│   └── tauri.conf.json
├── src/
│   ├── core/                     # 纯逻辑，无 React/Tauri 依赖
│   │   ├── types.ts              # 所有共享类型
│   │   ├── extractor.ts          # PDF → TextItem[]
│   │   ├── normalizer.ts         # TextItem[] → text + charMap
│   │   ├── tokenizer.ts          # text → Word[] (Intl.Segmenter)
│   │   ├── diff.ts               # Myers 词级 diff
│   │   ├── drift.ts              # 跨页漂移检测
│   │   ├── mapper.ts             # diff → Highlight[]
│   │   └── pipeline.ts           # 编排以上模块
│   ├── store/
│   │   └── useCompareStore.ts    # zustand 状态
│   ├── components/
│   │   ├── ui/                   # shadcn/ui 生成的组件
│   │   ├── UploadPanel.tsx
│   │   ├── PdfCanvas.tsx         # 单页 pdf.js canvas + 高亮层
│   │   ├── DiffSidebar.tsx
│   │   └── views/
│   │       ├── SideBySideView.tsx
│   │       ├── UnifiedView.tsx
│   │       └── OverlayView.tsx
│   ├── App.tsx
│   └── main.tsx
├── tests/
│   └── core/                     # 核心模块单测
└── docs/
```

---

## Task 1: 项目脚手架 (Tauri + Vite + React + TS)

**Files:**
- Create: 整个 Tauri + Vite React-TS 项目结构
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `src-tauri/`

- [ ] **Step 1: 用 create-tauri-app 生成脚手架**

Run:
```bash
npm create tauri-app@latest -- --template react-ts --manager npm --yes .
```
若目录非空报错，先在临时目录生成再拷贝，保留已有的 `docs/`、`测试合同.pdf`、`.git`、`.gitignore`。

- [ ] **Step 2: 安装依赖**

Run:
```bash
npm install
npm install pdfjs-dist zustand
npm install -D vitest @vitest/ui jsdom
```

- [ ] **Step 3: 配置 Vitest**

在 `vite.config.ts` 加入：
```ts
/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
```
在 `package.json` scripts 加入 `"test": "vitest run"`, `"test:watch": "vitest"`。

- [ ] **Step 4: 验证脚手架能跑**

Run: `npm run test` （无测试时应正常退出）
Run: `npx tsc --noEmit` （应无类型错误）
Expected: 均通过

- [ ] **Step 5: 提交**

```bash
git add -A
git commit -m "chore: scaffold Tauri + Vite + React + TS project"
```

---

## Task 2: 核心类型定义

**Files:**
- Create: `src/core/types.ts`
- Test: `tests/core/types.test.ts`

- [ ] **Step 1: 写类型定义**

`src/core/types.ts`:
```ts
export interface TextItem {
  str: string;
  page: number;      // 1-based
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CharPosition {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NormalizedDoc {
  text: string;
  charMap: CharPosition[]; // 长度 === text.length
}

export interface Word {
  text: string;
  charStart: number; // inclusive index into NormalizedDoc.text
  charEnd: number;   // exclusive
}

export type DiffType = "equal" | "insert" | "delete" | "replace";

export interface DiffOp {
  type: DiffType;
  baseWords: Word[];
  compareWords: Word[];
  drifted?: boolean;   // 仅 equal 可能为 true
  basePage?: number;
  comparePage?: number;
  diffId: string;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type HighlightType = "insert" | "delete" | "replace" | "drift";

export interface Highlight {
  side: "base" | "compare";
  page: number;
  rects: Rect[];
  diffType: HighlightType;
  diffId: string;
}
```

- [ ] **Step 2: 写一个编译期即验证的占位测试**

`tests/core/types.test.ts`:
```ts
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
```

- [ ] **Step 3: 运行测试**

Run: `npm run test -- tests/core/types.test.ts`
Expected: PASS

- [ ] **Step 4: 提交**

```bash
git add src/core/types.ts tests/core/types.test.ts
git commit -m "feat(core): add shared type definitions"
```

---

## Task 3: Tokenizer (分词)

**Files:**
- Create: `src/core/tokenizer.ts`
- Test: `tests/core/tokenizer.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/core/tokenizer.test.ts`:
```ts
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
```

- [ ] **Step 2: 运行验证失败**

Run: `npm run test -- tests/core/tokenizer.test.ts`
Expected: FAIL ("tokenize is not a function")

- [ ] **Step 3: 实现**

`src/core/tokenizer.ts`:
```ts
import type { Word } from "./types";

export function tokenize(text: string, locale = "zh"): Word[] {
  const seg = new Intl.Segmenter(locale, { granularity: "word" });
  const words: Word[] = [];
  let index = 0;
  for (const { segment } of seg.segment(text)) {
    const start = index;
    index += segment.length;
    if (segment.trim().length === 0) continue; // skip whitespace/punct-only
    words.push({ text: segment, charStart: start, charEnd: index });
  }
  return words;
}
```

- [ ] **Step 4: 运行验证通过**

Run: `npm run test -- tests/core/tokenizer.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/tokenizer.ts tests/core/tokenizer.test.ts
git commit -m "feat(core): add tokenizer with Intl.Segmenter"
```

---

## Task 4: DiffEngine (Myers 词级 diff)

**Files:**
- Create: `src/core/diff.ts`
- Test: `tests/core/diff.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/core/diff.test.ts`:
```ts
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
```

- [ ] **Step 2: 运行验证失败**

Run: `npm run test -- tests/core/diff.test.ts`
Expected: FAIL


- [ ] **Step 3: 实现 Myers diff + replace 合并**

`src/core/diff.ts`:
```ts
import type { Word, DiffOp } from "./types";

// 基于最长公共子序列的词级 diff，输出 equal/insert/delete，
// 再将相邻 delete+insert 合并为 replace。
export function diffWords(base: Word[], compare: Word[]): DiffOp[] {
  const n = base.length;
  const m = compare.length;
  // LCS DP 表
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array(m + 1).fill(0)
  );
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        base[i].text === compare[j].text
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  // 回溯生成原子操作序列
  type Raw = { type: "equal" | "insert" | "delete"; b?: Word; c?: Word };
  const raw: Raw[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (base[i].text === compare[j].text) {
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

  // 合并连续同类型 + 相邻 delete/insert -> replace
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
      while (k < raw.length && (raw[k].type === "delete" || raw[k].type === "insert")) {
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
```

- [ ] **Step 4: 运行验证通过**

Run: `npm run test -- tests/core/diff.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/diff.ts tests/core/diff.test.ts
git commit -m "feat(core): add word-level Myers diff engine"
```

---

## Task 5: Normalizer (TextItem[] → text + charMap)

**Files:**
- Create: `src/core/normalizer.ts`
- Test: `tests/core/normalizer.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/core/normalizer.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { normalize } from "../../src/core/normalizer";
import type { TextItem } from "../../src/core/types";

const item = (str: string, page: number, x: number, y: number): TextItem => ({
  str, page, x, y, width: str.length * 5, height: 10,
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
```

- [ ] **Step 2: 运行验证失败**

Run: `npm run test -- tests/core/normalizer.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现**

`src/core/normalizer.ts`:
```ts
import type { TextItem, NormalizedDoc, CharPosition } from "./types";

// 将 TextItem[] 拼接为连续文本，并为每个字符生成坐标映射。
// 每个 item 内的字符均分该 item 的宽度作为近似字符坐标。
export function normalize(items: TextItem[]): NormalizedDoc {
  let text = "";
  const charMap: CharPosition[] = [];
  for (const it of items) {
    const chars = [...it.str];
    if (chars.length === 0) continue;
    const charWidth = it.width / chars.length;
    for (let c = 0; c < chars.length; c++) {
      text += chars[c];
      charMap.push({
        page: it.page,
        x: it.x + charWidth * c,
        y: it.y,
        width: charWidth,
        height: it.height,
      });
    }
  }
  return { text, charMap };
}
```

- [ ] **Step 4: 运行验证通过**

Run: `npm run test -- tests/core/normalizer.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/normalizer.ts tests/core/normalizer.test.ts
git commit -m "feat(core): add text normalizer with char position map"
```

---

## Task 6: DriftDetector (跨页漂移)

**Files:**
- Create: `src/core/drift.ts`
- Test: `tests/core/drift.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/core/drift.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { markDrift } from "../../src/core/drift";
import type { DiffOp, NormalizedDoc } from "../../src/core/types";

function docWithPages(pages: number[]): NormalizedDoc {
  return {
    text: "x".repeat(pages.length),
    charMap: pages.map((p) => ({ page: p, x: 0, y: 0, width: 5, height: 10 })),
  };
}

describe("markDrift", () => {
  it("marks equal block as drifted when pages differ", () => {
    const baseDoc = docWithPages([1]);
    const cmpDoc = docWithPages([2]);
    const ops: DiffOp[] = [{
      type: "equal",
      baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      diffId: "d0",
    }];
    const out = markDrift(ops, baseDoc, cmpDoc);
    expect(out[0].drifted).toBe(true);
    expect(out[0].basePage).toBe(1);
    expect(out[0].comparePage).toBe(2);
  });

  it("does not mark drift when pages match", () => {
    const doc = docWithPages([1]);
    const ops: DiffOp[] = [{
      type: "equal",
      baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      diffId: "d0",
    }];
    const out = markDrift(ops, doc, doc);
    expect(out[0].drifted).toBe(false);
  });

  it("ignores non-equal ops", () => {
    const doc = docWithPages([1]);
    const ops: DiffOp[] = [{
      type: "insert", baseWords: [], compareWords: [], diffId: "d0",
    }];
    const out = markDrift(ops, doc, doc);
    expect(out[0].drifted).toBeUndefined();
  });
});
```

- [ ] **Step 2: 运行验证失败**

Run: `npm run test -- tests/core/drift.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现**

`src/core/drift.ts`:
```ts
import type { DiffOp, NormalizedDoc } from "./types";

export function markDrift(
  ops: DiffOp[],
  baseDoc: NormalizedDoc,
  compareDoc: NormalizedDoc
): DiffOp[] {
  return ops.map((op) => {
    if (op.type !== "equal") return op;
    const bw = op.baseWords[0];
    const cw = op.compareWords[0];
    if (!bw || !cw) return { ...op, drifted: false };
    const basePage = baseDoc.charMap[bw.charStart]?.page;
    const comparePage = compareDoc.charMap[cw.charStart]?.page;
    return {
      ...op,
      basePage,
      comparePage,
      drifted: basePage !== undefined && comparePage !== undefined && basePage !== comparePage,
    };
  });
}
```

- [ ] **Step 4: 运行验证通过**

Run: `npm run test -- tests/core/drift.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/drift.ts tests/core/drift.test.ts
git commit -m "feat(core): add cross-page drift detector"
```

---

## Task 7: PositionMapper (diff → Highlight[])

**Files:**
- Create: `src/core/mapper.ts`
- Test: `tests/core/mapper.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/core/mapper.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { mapHighlights } from "../../src/core/mapper";
import type { DiffOp, NormalizedDoc } from "../../src/core/types";

function doc(len: number, page = 1): NormalizedDoc {
  return {
    text: "x".repeat(len),
    charMap: Array.from({ length: len }, (_, i) => ({
      page, x: i * 5, y: 100, width: 5, height: 10,
    })),
  };
}

describe("mapHighlights", () => {
  it("creates compare-side highlight for insert", () => {
    const ops: DiffOp[] = [{
      type: "insert", baseWords: [],
      compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      diffId: "d0",
    }];
    const hs = mapHighlights(ops, doc(1), doc(1));
    expect(hs).toHaveLength(1);
    expect(hs[0].side).toBe("compare");
    expect(hs[0].diffType).toBe("insert");
    expect(hs[0].rects.length).toBeGreaterThan(0);
  });

  it("creates base-side highlight for delete", () => {
    const ops: DiffOp[] = [{
      type: "delete",
      baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      compareWords: [], diffId: "d0",
    }];
    const hs = mapHighlights(ops, doc(1), doc(1));
    expect(hs[0].side).toBe("base");
    expect(hs[0].diffType).toBe("delete");
  });

  it("creates both-side highlights for replace", () => {
    const ops: DiffOp[] = [{
      type: "replace",
      baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      diffId: "d0",
    }];
    const hs = mapHighlights(ops, doc(1), doc(1));
    expect(hs.map((h) => h.side).sort()).toEqual(["base", "compare"]);
  });

  it("creates drift highlight for drifted equal", () => {
    const ops: DiffOp[] = [{
      type: "equal",
      baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      drifted: true, basePage: 1, comparePage: 2, diffId: "d0",
    }];
    const hs = mapHighlights(ops, doc(1, 1), doc(1, 2));
    expect(hs.some((h) => h.diffType === "drift")).toBe(true);
  });

  it("ignores non-drifted equal", () => {
    const ops: DiffOp[] = [{
      type: "equal",
      baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
      drifted: false, diffId: "d0",
    }];
    const hs = mapHighlights(ops, doc(1), doc(1));
    expect(hs).toHaveLength(0);
  });
});
```

- [ ] **Step 2: 运行验证失败**

Run: `npm run test -- tests/core/mapper.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现**

`src/core/mapper.ts`:
```ts
import type { DiffOp, NormalizedDoc, Highlight, Word, CharPosition, Rect } from "./types";

// 将一组词的字符坐标合并为按页、按行分组的矩形。
function wordsToRects(words: Word[], charMap: CharPosition[]): Map<number, Rect[]> {
  const byPage = new Map<number, Rect[]>();
  for (const w of words) {
    // 按 y 坐标聚合同一行的字符
    const rows = new Map<string, CharPosition[]>();
    for (let i = w.charStart; i < w.charEnd; i++) {
      const cp = charMap[i];
      if (!cp) continue;
      const key = `${cp.page}:${Math.round(cp.y)}`;
      if (!rows.has(key)) rows.set(key, []);
      rows.get(key)!.push(cp);
    }
    for (const [, cps] of rows) {
      const page = cps[0].page;
      const minX = Math.min(...cps.map((c) => c.x));
      const maxX = Math.max(...cps.map((c) => c.x + c.width));
      const y = cps[0].y;
      const height = Math.max(...cps.map((c) => c.height));
      if (!byPage.has(page)) byPage.set(page, []);
      byPage.get(page)!.push({ x: minX, y, width: maxX - minX, height });
    }
  }
  return byPage;
}

function push(out: Highlight[], side: "base" | "compare", type: Highlight["diffType"], id: string, byPage: Map<number, Rect[]>) {
  for (const [page, rects] of byPage) {
    out.push({ side, page, rects, diffType: type, diffId: id });
  }
}

export function mapHighlights(
  ops: DiffOp[],
  baseDoc: NormalizedDoc,
  compareDoc: NormalizedDoc
): Highlight[] {
  const out: Highlight[] = [];
  for (const op of ops) {
    if (op.type === "equal") {
      if (op.drifted) {
        push(out, "base", "drift", op.diffId, wordsToRects(op.baseWords, baseDoc.charMap));
        push(out, "compare", "drift", op.diffId, wordsToRects(op.compareWords, compareDoc.charMap));
      }
      continue;
    }
    if (op.type === "insert") {
      push(out, "compare", "insert", op.diffId, wordsToRects(op.compareWords, compareDoc.charMap));
    } else if (op.type === "delete") {
      push(out, "base", "delete", op.diffId, wordsToRects(op.baseWords, baseDoc.charMap));
    } else if (op.type === "replace") {
      push(out, "base", "replace", op.diffId, wordsToRects(op.baseWords, baseDoc.charMap));
      push(out, "compare", "replace", op.diffId, wordsToRects(op.compareWords, compareDoc.charMap));
    }
  }
  return out;
}
```

- [ ] **Step 4: 运行验证通过**

Run: `npm run test -- tests/core/mapper.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/mapper.ts tests/core/mapper.test.ts
git commit -m "feat(core): add position mapper diff->highlights"
```

---

## Task 8: Extractor (pdf.js → TextItem[])

**Files:**
- Create: `src/core/extractor.ts`
- Test: `tests/core/extractor.test.ts`

> 注意：extractor 依赖 pdf.js。为可测试性，`extractText` 接受一个已加载的 pdf document 对象（依赖注入），真正的加载在 UI 层完成。这样单测可传入 mock。

- [ ] **Step 1: 写失败测试（用 mock pdf document）**

`tests/core/extractor.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { extractFromDocument, type PdfLike } from "../../src/core/extractor";

// 构造一个最小 mock：2 页，每页一个 text item
function mockDoc(): PdfLike {
  const makePage = (str: string, pageY: number) => ({
    getViewport: () => ({ height: 800 }),
    getTextContent: async () => ({
      items: [{ str, transform: [1, 0, 0, 1, 10, pageY], width: 50, height: 12 }],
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
    // viewport height 800, item transform y=700 => top-left y = 800-700-height
    expect(items[0].y).toBeCloseTo(800 - 700 - 12);
  });
});
```

- [ ] **Step 2: 运行验证失败**

Run: `npm run test -- tests/core/extractor.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现**

`src/core/extractor.ts`:
```ts
import type { TextItem } from "./types";

// 对 pdf.js document 的最小接口约束，便于测试注入 mock。
export interface PdfTextItem {
  str: string;
  transform: number[]; // [a,b,c,d,e,f]; e=x, f=y (bottom-left origin)
  width: number;
  height: number;
}
export interface PdfPageLike {
  getViewport: (opts?: { scale?: number }) => { height: number };
  getTextContent: () => Promise<{ items: PdfTextItem[] }>;
}
export interface PdfLike {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageLike>;
}

export async function extractFromDocument(doc: PdfLike): Promise<TextItem[]> {
  const out: TextItem[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport();
    const content = await page.getTextContent();
    for (const it of content.items) {
      if (!it.str) continue;
      const x = it.transform[4];
      const yBottom = it.transform[5];
      // pdf.js 原点在左下，转换为左上坐标系
      const y = viewport.height - yBottom - it.height;
      out.push({ str: it.str, page: p, x, y, width: it.width, height: it.height });
    }
  }
  return out;
}
```

- [ ] **Step 4: 运行验证通过**

Run: `npm run test -- tests/core/extractor.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/extractor.ts tests/core/extractor.test.ts
git commit -m "feat(core): add pdf.js text extractor with DI"
```

---

## Task 9: Pipeline (编排)

**Files:**
- Create: `src/core/pipeline.ts`
- Test: `tests/core/pipeline.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/core/pipeline.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { comparePdfs, type CompareResult } from "../../src/core/pipeline";
import type { TextItem } from "../../src/core/types";

const it1 = (str: string, page: number, x: number): TextItem => ({
  str, page, x, y: 100, width: str.length * 5, height: 10,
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
```

- [ ] **Step 2: 运行验证失败**

Run: `npm run test -- tests/core/pipeline.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现**

`src/core/pipeline.ts`:
```ts
import type { TextItem, DiffOp, Highlight } from "./types";
import { normalize } from "./normalizer";
import { tokenize } from "./tokenizer";
import { diffWords } from "./diff";
import { markDrift } from "./drift";
import { mapHighlights } from "./mapper";

export interface CompareStats {
  insert: number;
  delete: number;
  replace: number;
  drift: number;
}
export interface CompareResult {
  ops: DiffOp[];
  highlights: Highlight[];
  stats: CompareStats;
  baseText: string;
  compareText: string;
}

export function comparePdfs(baseItems: TextItem[], compareItems: TextItem[]): CompareResult {
  const baseDoc = normalize(baseItems);
  const compareDoc = normalize(compareItems);
  const baseWords = tokenize(baseDoc.text);
  const compareWords = tokenize(compareDoc.text);
  let ops = diffWords(baseWords, compareWords);
  ops = markDrift(ops, baseDoc, compareDoc);
  const highlights = mapHighlights(ops, baseDoc, compareDoc);
  const stats: CompareStats = { insert: 0, delete: 0, replace: 0, drift: 0 };
  for (const op of ops) {
    if (op.type === "insert") stats.insert++;
    else if (op.type === "delete") stats.delete++;
    else if (op.type === "replace") stats.replace++;
    else if (op.type === "equal" && op.drifted) stats.drift++;
  }
  return { ops, highlights, stats, baseText: baseDoc.text, compareText: compareDoc.text };
}
```

- [ ] **Step 4: 运行验证通过**

Run: `npm run test -- tests/core/pipeline.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/pipeline.ts tests/core/pipeline.test.ts
git commit -m "feat(core): add compare pipeline orchestration"
```

---

## Task 10: Tailwind + shadcn/ui 初始化

**Files:**
- Modify: `tailwind.config.js`, `src/index.css`, `components.json`

- [ ] **Step 1: 安装并初始化 Tailwind**

Run:
```bash
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

- [ ] **Step 2: 配置 content 路径**

`tailwind.config.js`:
```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
```

- [ ] **Step 3: 引入 Tailwind 指令**

`src/index.css` 顶部加入：
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 4: 初始化 shadcn/ui 并添加组件**

Run:
```bash
npx shadcn@latest init -d
npx shadcn@latest add button tabs card badge tooltip scroll-area
```

- [ ] **Step 5: 验证构建**

Run: `npm run build`
Expected: 构建成功，无 CSS/类型错误

- [ ] **Step 6: 提交**

```bash
git add -A
git commit -m "chore: setup tailwind and shadcn/ui"
```

---

## Task 11: zustand Store

**Files:**
- Create: `src/store/useCompareStore.ts`
- Test: `tests/store/store.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/store/store.test.ts`:
```ts
import { describe, it, expect, beforeEach } from "vitest";
import { useCompareStore } from "../../src/store/useCompareStore";
import type { CompareResult } from "../../src/core/pipeline";

const emptyResult: CompareResult = {
  ops: [], highlights: [], baseText: "", compareText: "",
  stats: { insert: 0, delete: 0, replace: 0, drift: 0 },
};

describe("useCompareStore", () => {
  beforeEach(() => {
    useCompareStore.setState({ result: null, activeDiffId: null, view: "side" });
  });

  it("stores compare result", () => {
    useCompareStore.getState().setResult(emptyResult);
    expect(useCompareStore.getState().result).toBe(emptyResult);
  });

  it("sets active diff id", () => {
    useCompareStore.getState().setActiveDiff("d5");
    expect(useCompareStore.getState().activeDiffId).toBe("d5");
  });

  it("switches view", () => {
    useCompareStore.getState().setView("unified");
    expect(useCompareStore.getState().view).toBe("unified");
  });
});
```

- [ ] **Step 2: 运行验证失败**

Run: `npm run test -- tests/store/store.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现**

`src/store/useCompareStore.ts`:
```ts
import { create } from "zustand";
import type { CompareResult } from "../core/pipeline";

export type ViewMode = "side" | "unified" | "overlay";

interface CompareState {
  result: CompareResult | null;
  activeDiffId: string | null;
  view: ViewMode;
  setResult: (r: CompareResult) => void;
  setActiveDiff: (id: string | null) => void;
  setView: (v: ViewMode) => void;
}

export const useCompareStore = create<CompareState>((set) => ({
  result: null,
  activeDiffId: null,
  view: "side",
  setResult: (result) => set({ result }),
  setActiveDiff: (activeDiffId) => set({ activeDiffId }),
  setView: (view) => set({ view }),
}));
```

- [ ] **Step 4: 运行验证通过**

Run: `npm run test -- tests/store/store.test.ts`
Expected: PASS （注意：需在 vitest config 中为该测试启用；store 测试无需 DOM）

- [ ] **Step 5: 提交**

```bash
git add src/store/useCompareStore.ts tests/store/store.test.ts
git commit -m "feat(store): add zustand compare store"
```

---

## Task 12: PDF 加载封装 (pdf.js worker)

**Files:**
- Create: `src/lib/pdfLoader.ts`

> 此模块桥接 UI 与 core/extractor：用 pdfjs-dist 加载文件为 PdfLike，交给 extractFromDocument。因涉及 worker 与浏览器 API，不做单测，靠 UI 冒烟验证。

- [ ] **Step 1: 实现加载器**

`src/lib/pdfLoader.ts`:
```ts
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { extractFromDocument } from "../core/extractor";
import type { TextItem } from "../core/types";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export async function loadPdf(data: ArrayBuffer) {
  return pdfjsLib.getDocument({ data }).promise;
}

export async function extractTextItems(data: ArrayBuffer): Promise<TextItem[]> {
  const doc = await loadPdf(data);
  return extractFromDocument(doc as any);
}
```

- [ ] **Step 2: 验证类型编译**

Run: `npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: 提交**

```bash
git add src/lib/pdfLoader.ts
git commit -m "feat(lib): add pdf.js loader bridging to core extractor"
```

---

## Task 13: UploadPanel 组件

**Files:**
- Create: `src/components/UploadPanel.tsx`

- [ ] **Step 1: 实现上传面板**

`src/components/UploadPanel.tsx`:
```tsx
import { useState } from "react";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { extractTextItems } from "../lib/pdfLoader";
import { comparePdfs } from "../core/pipeline";
import { useCompareStore } from "../store/useCompareStore";

export function UploadPanel() {
  const setResult = useCompareStore((s) => s.setResult);
  const [baseBuf, setBaseBuf] = useState<ArrayBuffer | null>(null);
  const [cmpBuf, setCmpBuf] = useState<ArrayBuffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function readFile(f: File, set: (b: ArrayBuffer) => void) {
    set(await f.arrayBuffer());
  }

  async function run() {
    if (!baseBuf || !cmpBuf) return;
    setBusy(true);
    setError(null);
    try {
      const [b, c] = await Promise.all([
        extractTextItems(baseBuf.slice(0)),
        extractTextItems(cmpBuf.slice(0)),
      ]);
      if (b.length === 0 || c.length === 0) {
        setError("该 PDF 无可提取文本（可能是扫描件），本工具不支持图片文字对比。");
        return;
      }
      setResult(comparePdfs(b, c));
    } catch (e) {
      setError("无法解析 PDF：" + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6 flex flex-col gap-4 max-w-xl mx-auto mt-10">
      <h1 className="text-xl font-semibold">PDF 内容对比</h1>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">基准 PDF</span>
        <input type="file" accept="application/pdf"
          onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0], setBaseBuf)} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">对比 PDF</span>
        <input type="file" accept="application/pdf"
          onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0], setCmpBuf)} />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button disabled={!baseBuf || !cmpBuf || busy} onClick={run}>
        {busy ? "对比中…" : "开始对比"}
      </Button>
    </Card>
  );
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: 提交**

```bash
git add src/components/UploadPanel.tsx
git commit -m "feat(ui): add upload panel"
```

---

## Task 14: PdfCanvas 组件（页面渲染 + 高亮层）

**Files:**
- Create: `src/components/PdfCanvas.tsx`

- [ ] **Step 1: 实现**

`src/components/PdfCanvas.tsx`:
```tsx
import { useEffect, useRef } from "react";
import type { Highlight } from "../core/types";
import { useCompareStore } from "../store/useCompareStore";

const COLORS: Record<Highlight["diffType"], string> = {
  insert: "rgba(34,197,94,0.35)",
  delete: "rgba(239,68,68,0.35)",
  replace: "rgba(234,179,8,0.35)",
  drift: "rgba(234,179,8,0.25)",
};

interface Props {
  page: any;          // pdfjs page proxy
  scale: number;
  highlights: Highlight[]; // 仅本页本侧
}

export function PdfCanvas({ page, scale, highlights }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const setActiveDiff = useCompareStore((s) => s.setActiveDiff);
  const activeDiffId = useCompareStore((s) => s.activeDiffId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const viewport = page.getViewport({ scale });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d")!;
    const task = page.render({ canvasContext: ctx, viewport });
    return () => task.cancel?.();
  }, [page, scale]);

  const viewport = page.getViewport({ scale });
  return (
    <div className="relative" style={{ width: viewport.width, height: viewport.height }}>
      <canvas ref={canvasRef} />
      <svg className="absolute inset-0 pointer-events-none" width={viewport.width} height={viewport.height}>
        {highlights.flatMap((h) =>
          h.rects.map((r, i) => (
            <rect key={h.diffId + i}
              x={r.x * scale} y={r.y * scale}
              width={r.width * scale} height={r.height * scale}
              fill={COLORS[h.diffType]}
              stroke={activeDiffId === h.diffId ? "#000" : "transparent"}
              strokeWidth={1}
              className="pointer-events-auto cursor-pointer"
              onClick={() => setActiveDiff(h.diffId)} />
          ))
        )}
      </svg>
    </div>
  );
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: 提交**

```bash
git add src/components/PdfCanvas.tsx
git commit -m "feat(ui): add pdf canvas with highlight overlay"
```

---

## Task 15: 视图容器 + PDF 渲染状态

**Files:**
- Create: `src/lib/usePdfDocument.ts`
- Create: `src/components/PdfPages.tsx`

- [ ] **Step 1: 实现文档 hook**

`src/lib/usePdfDocument.ts`:
```ts
import { useEffect, useState } from "react";
import { loadPdf } from "./pdfLoader";

export function usePdfDocument(data: ArrayBuffer | null) {
  const [doc, setDoc] = useState<any>(null);
  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    loadPdf(data.slice(0)).then((d) => !cancelled && setDoc(d));
    return () => { cancelled = true; };
  }, [data]);
  return doc;
}
```

- [ ] **Step 2: 实现分页渲染容器**

`src/components/PdfPages.tsx`:
```tsx
import { useEffect, useState } from "react";
import { PdfCanvas } from "./PdfCanvas";
import type { Highlight } from "../core/types";

interface Props {
  doc: any;
  side: "base" | "compare";
  highlights: Highlight[];
  scale?: number;
}

export function PdfPages({ doc, side, highlights, scale = 1.2 }: Props) {
  const [pages, setPages] = useState<any[]>([]);
  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    (async () => {
      const arr: any[] = [];
      for (let p = 1; p <= doc.numPages; p++) arr.push(await doc.getPage(p));
      if (!cancelled) setPages(arr);
    })();
    return () => { cancelled = true; };
  }, [doc]);

  return (
    <div className="flex flex-col items-center gap-4">
      {pages.map((page, idx) => (
        <PdfCanvas key={idx} page={page} scale={scale}
          highlights={highlights.filter((h) => h.side === side && h.page === idx + 1)} />
      ))}
    </div>
  );
}
```

- [ ] **Step 3: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 4: 提交**

```bash
git add src/lib/usePdfDocument.ts src/components/PdfPages.tsx
git commit -m "feat(ui): add pdf document hook and paged renderer"
```

---

## Task 16: SideBySideView (并排双栏)

**Files:**
- Create: `src/components/views/SideBySideView.tsx`

- [ ] **Step 1: 实现**

`src/components/views/SideBySideView.tsx`:
```tsx
import { PdfPages } from "../PdfPages";
import { ScrollArea } from "../ui/scroll-area";
import { usePdfDocument } from "../../lib/usePdfDocument";
import { useCompareStore } from "../../store/useCompareStore";

interface Props { baseBuf: ArrayBuffer; compareBuf: ArrayBuffer; }

export function SideBySideView({ baseBuf, compareBuf }: Props) {
  const baseDoc = usePdfDocument(baseBuf);
  const cmpDoc = usePdfDocument(compareBuf);
  const highlights = useCompareStore((s) => s.result?.highlights ?? []);

  return (
    <div className="grid grid-cols-2 gap-2 h-full">
      <ScrollArea className="border rounded">
        <div className="p-2 text-xs text-muted-foreground sticky top-0 bg-background">基准</div>
        {baseDoc && <PdfPages doc={baseDoc} side="base" highlights={highlights} />}
      </ScrollArea>
      <ScrollArea className="border rounded">
        <div className="p-2 text-xs text-muted-foreground sticky top-0 bg-background">对比</div>
        {cmpDoc && <PdfPages doc={cmpDoc} side="compare" highlights={highlights} />}
      </ScrollArea>
    </div>
  );
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: 提交**

```bash
git add src/components/views/SideBySideView.tsx
git commit -m "feat(ui): add side-by-side view"
```

---

## Task 17: UnifiedView (统一视图 / GitHub PR 风格)

**Files:**
- Create: `src/components/views/UnifiedView.tsx`

- [ ] **Step 1: 实现**

`src/components/views/UnifiedView.tsx`:
```tsx
import { useCompareStore } from "../../store/useCompareStore";
import { ScrollArea } from "../ui/scroll-area";

export function UnifiedView() {
  const ops = useCompareStore((s) => s.result?.ops ?? []);
  const setActiveDiff = useCompareStore((s) => s.setActiveDiff);

  return (
    <ScrollArea className="h-full border rounded p-4 font-mono text-sm leading-6">
      {ops.map((op) => {
        const baseText = op.baseWords.map((w) => w.text).join("");
        const cmpText = op.compareWords.map((w) => w.text).join("");
        if (op.type === "equal") {
          if (op.drifted) {
            return (
              <span key={op.diffId} className="bg-yellow-100" title={`位置漂移：第${op.basePage}页 → 第${op.comparePage}页`}
                onClick={() => setActiveDiff(op.diffId)}>{baseText}</span>
            );
          }
          return <span key={op.diffId}>{baseText}</span>;
        }
        return (
          <span key={op.diffId} className="cursor-pointer" onClick={() => setActiveDiff(op.diffId)}>
            {(op.type === "delete" || op.type === "replace") && (
              <span className="bg-red-100 line-through text-red-700">{baseText}</span>
            )}
            {(op.type === "insert" || op.type === "replace") && (
              <span className="bg-green-100 text-green-700">{cmpText}</span>
            )}
          </span>
        );
      })}
    </ScrollArea>
  );
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: 提交**

```bash
git add src/components/views/UnifiedView.tsx
git commit -m "feat(ui): add unified diff view"
```

---

## Task 18: OverlayView (叠加标记)

**Files:**
- Create: `src/components/views/OverlayView.tsx`

- [ ] **Step 1: 实现**

`src/components/views/OverlayView.tsx`:
```tsx
import { PdfPages } from "../PdfPages";
import { ScrollArea } from "../ui/scroll-area";
import { usePdfDocument } from "../../lib/usePdfDocument";
import { useCompareStore } from "../../store/useCompareStore";

interface Props { compareBuf: ArrayBuffer; }

// 只渲染对比 PDF，展示所有 compare 侧高亮（含 replace/insert/drift）。
export function OverlayView({ compareBuf }: Props) {
  const cmpDoc = usePdfDocument(compareBuf);
  const highlights = useCompareStore((s) => s.result?.highlights ?? []);
  return (
    <ScrollArea className="h-full border rounded">
      {cmpDoc && <PdfPages doc={cmpDoc} side="compare" highlights={highlights} />}
    </ScrollArea>
  );
}
```

> 注：hover 显示基准原文的 tooltip 在 PdfCanvas 的 rect 上通过 title 或 shadcn Tooltip 实现。为保持 PdfCanvas 单一职责，此增强作为后续迭代，首版点击高亮即可在侧栏看到对照。

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: 提交**

```bash
git add src/components/views/OverlayView.tsx
git commit -m "feat(ui): add overlay view"
```

---

## Task 19: DiffSidebar (差异导航侧栏)

**Files:**
- Create: `src/components/DiffSidebar.tsx`

- [ ] **Step 1: 实现**

`src/components/DiffSidebar.tsx`:
```tsx
import { useCompareStore } from "../store/useCompareStore";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";

const LABEL: Record<string, string> = {
  insert: "新增", delete: "删除", replace: "修改", drift: "漂移",
};
const CLS: Record<string, string> = {
  insert: "bg-green-100 text-green-700",
  delete: "bg-red-100 text-red-700",
  replace: "bg-yellow-100 text-yellow-700",
  drift: "bg-amber-100 text-amber-700",
};

export function DiffSidebar() {
  const result = useCompareStore((s) => s.result);
  const setActiveDiff = useCompareStore((s) => s.setActiveDiff);
  const activeDiffId = useCompareStore((s) => s.activeDiffId);
  if (!result) return null;
  const { stats, ops } = result;

  const items = ops.filter(
    (o) => o.type !== "equal" || o.drifted
  );

  return (
    <div className="w-64 border-l flex flex-col h-full">
      <div className="p-3 flex gap-2 flex-wrap border-b">
        <Badge className="bg-green-100 text-green-700">+{stats.insert}</Badge>
        <Badge className="bg-red-100 text-red-700">-{stats.delete}</Badge>
        <Badge className="bg-yellow-100 text-yellow-700">~{stats.replace}</Badge>
        <Badge className="bg-amber-100 text-amber-700">⇄{stats.drift}</Badge>
      </div>
      <ScrollArea className="flex-1">
        {items.map((op) => {
          const kind = op.type === "equal" ? "drift" : op.type;
          const preview =
            (op.baseWords.map((w) => w.text).join("") ||
              op.compareWords.map((w) => w.text).join("")).slice(0, 30);
          return (
            <button key={op.diffId}
              className={`block w-full text-left px-3 py-2 text-xs border-b hover:bg-muted ${activeDiffId === op.diffId ? "bg-muted" : ""}`}
              onClick={() => setActiveDiff(op.diffId)}>
              <span className={`inline-block px-1 rounded mr-2 ${CLS[kind]}`}>{LABEL[kind]}</span>
              {preview}
            </button>
          );
        })}
      </ScrollArea>
    </div>
  );
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: 提交**

```bash
git add src/components/DiffSidebar.tsx
git commit -m "feat(ui): add diff navigation sidebar"
```

---

## Task 20: App 组装 + Tab 切换

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: 组装主界面**

`src/App.tsx`:
```tsx
import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./components/ui/tabs";
import { UploadPanel } from "./components/UploadPanel";
import { SideBySideView } from "./components/views/SideBySideView";
import { UnifiedView } from "./components/views/UnifiedView";
import { OverlayView } from "./components/views/OverlayView";
import { DiffSidebar } from "./components/DiffSidebar";
import { useCompareStore } from "./store/useCompareStore";

export default function App() {
  const result = useCompareStore((s) => s.result);
  const [bufs, setBufs] = useState<{ base: ArrayBuffer; cmp: ArrayBuffer } | null>(null);

  if (!result || !bufs) {
    return <UploadPanel onReady={(base, cmp) => setBufs({ base, cmp })} />;
  }

  return (
    <div className="flex h-screen">
      <div className="flex-1 flex flex-col p-2">
        <Tabs defaultValue="side" className="flex-1 flex flex-col">
          <TabsList>
            <TabsTrigger value="side">并排</TabsTrigger>
            <TabsTrigger value="unified">统一</TabsTrigger>
            <TabsTrigger value="overlay">叠加</TabsTrigger>
          </TabsList>
          <TabsContent value="side" className="flex-1">
            <SideBySideView baseBuf={bufs.base} compareBuf={bufs.cmp} />
          </TabsContent>
          <TabsContent value="unified" className="flex-1">
            <UnifiedView />
          </TabsContent>
          <TabsContent value="overlay" className="flex-1">
            <OverlayView compareBuf={bufs.cmp} />
          </TabsContent>
        </Tabs>
      </div>
      <DiffSidebar />
    </div>
  );
}
```

- [ ] **Step 2: 更新 UploadPanel 暴露 onReady**

修改 `src/components/UploadPanel.tsx`：为 props 增加 `onReady?: (base: ArrayBuffer, cmp: ArrayBuffer) => void`，在 `run()` 成功 setResult 后调用 `onReady?.(baseBuf, cmpBuf)`。

- [ ] **Step 3: 验证编译与构建**

Run: `npx tsc --noEmit && npm run build`
Expected: 无错误，构建成功

- [ ] **Step 4: 提交**

```bash
git add src/App.tsx src/components/UploadPanel.tsx
git commit -m "feat(ui): assemble app with tab-switchable views"
```

---

## Task 21: 端到端冒烟测试（真实 PDF）

**Files:**
- 使用仓库内 `测试合同.pdf` 及其手工修改版

- [ ] **Step 1: 准备对比样本**

复制 `测试合同.pdf` 为 `测试合同_修改版.pdf`，用任意 PDF 编辑器改动几处文字（增一句、删一句、改一个词），并制造一处跨页漂移（在前面插入一大段使后文顺延到下一页）。放入项目根目录（测试用，不提交）。

- [ ] **Step 2: 启动开发服务器**

Run: `npm run tauri dev`
Expected: Tauri 窗口打开，显示上传面板

- [ ] **Step 3: 手动验证清单**

- [ ] 上传两个 PDF，点击"开始对比"无报错
- [ ] 并排视图：两侧 PDF 正常渲染，差异处有彩色高亮框
- [ ] 统一视图：删除处红色删除线，新增处绿色，漂移处黄色
- [ ] 叠加视图：仅对比 PDF，高亮标出增改
- [ ] 侧栏：统计徽章数字正确，点击某项能高亮对应差异（activeDiffId 生效，rect 出现黑边框）
- [ ] 漂移的段落标为黄色，未计入增删改统计

- [ ] **Step 4: 修复发现的问题**

针对冒烟测试暴露的坐标偏移、渲染错位、diff 误判等问题定位修复。每修一处提交一次。

- [ ] **Step 5: 提交（若有修复）**

```bash
git add -A
git commit -m "fix: address issues found in e2e smoke test"
```

---

## Task 22: Tauri 打包配置与构建

**Files:**
- Modify: `src-tauri/tauri.conf.json`

- [ ] **Step 1: 配置应用元信息**

`src-tauri/tauri.conf.json` 设置 `productName` 为 "PDF对比"、`identifier` 为 `com.pdfcompare.app`、窗口默认尺寸 1280x800、`title` 为 "PDF 内容对比"。

- [ ] **Step 2: 构建生产包**

Run: `npm run tauri build`
Expected: 在 `src-tauri/target/release/bundle/` 下生成可执行文件（macOS `.app`/`.dmg`）

- [ ] **Step 3: 验证产物**

打开生成的 `.app`，重复 Task 21 的手动验证清单核心项（上传→对比→三视图切换）。
Expected: 免安装运行正常

- [ ] **Step 4: 提交配置**

```bash
git add src-tauri/tauri.conf.json
git commit -m "chore: configure tauri bundle for distribution"
```

---

## 完成标准

- [ ] 所有 core 单测通过 (`npm run test`)
- [ ] `npx tsc --noEmit` 无类型错误
- [ ] `npm run build` 成功
- [ ] 端到端冒烟测试清单全部通过
- [ ] `tauri build` 产出可运行的免安装可执行文件
- [ ] 词级 diff、跨页漂移检测、三视图切换、差异导航全部工作
