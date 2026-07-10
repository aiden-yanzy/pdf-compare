# PDF 内容对比工具 — 设计文档

**日期**: 2026-07-10
**状态**: 待评审

## 1. 背景与目标

现有的 PDF 对比工具大多是**像素级对比**，存在两个核心问题：

1. **无法处理内容跨页漂移** — 当生成的 PDF 因内容增删导致某段文字从第 N 页挪到第 N+1 页时，像素对比会把整片区域标为"不同"，产生大量噪音。
2. **类 Git compare 展示不友好** — 无法直观看出"到底改了哪个词"。

**目标**：构建一个**内容感知**的 PDF 对比工具，以一份 PDF 为基准，在另一份 PDF 上标记出差异，并提供多种对比视图。产物为**免安装、可到处执行的桌面应用**。

### 非目标 (YAGNI)

- 不做像素级/图像对比
- 不做 PDF 编辑或批注写回原文件
- 不识别图片内文字（OCR）—— 仅对比 PDF 文本层
- 不做多人协作、云端存储、账号系统
- 首版不做 PDF 内嵌表格的结构化对比（表格文本仍按普通文本流对比）

## 2. 技术栈

| 层 | 选型 | 说明 |
|----|------|------|
| 应用外壳 | **Tauri 2.x** | 打包为单个可执行文件，跨平台，产物 ~8MB |
| 前端框架 | **React 18 + Vite** | 静态 SPA，Tauri WebView 内运行 |
| UI 组件 | **shadcn/ui + Tailwind CSS** | 组件库 |
| PDF 解析/渲染 | **pdfjs-dist** | 文本提取 + 页面 canvas 渲染，全部在 WebView 内 |
| Diff 算法 | **自实现 Myers diff** (词级) | 轻量、无重依赖 |
| 分词 | **Intl.Segmenter** | 浏览器原生，支持中文分词 |
| 状态管理 | **zustand** | 轻量 |

**架构原则**：所有 PDF 处理逻辑都在 WebView 前端完成（pdf.js）。Rust 侧仅负责窗口创建、文件打开对话框和打包，不参与 PDF 解析。这样保证了逻辑可在纯浏览器环境独立测试。

## 3. 系统架构

```
┌──────────────────────── Tauri App ────────────────────────┐
│                                                             │
│  Rust Core (最小化)          WebView (React SPA)             │
│  ┌──────────────┐            ┌───────────────────────────┐ │
│  │ 窗口管理       │            │  UI Layer                  │ │
│  │ 文件对话框     │◄──IPC────►│  - 上传区 (两个 PDF)        │ │
│  │ 打包/分发      │            │  - 视图 Tabs               │ │
│  └──────────────┘            │  - 差异导航侧栏             │ │
│                               ├───────────────────────────┤ │
│                               │  Core Logic (纯 TS 模块)    │ │
│                               │  - PdfExtractor            │ │
│                               │  - TextNormalizer          │ │
│                               │  - DiffEngine (Myers)      │ │
│                               │  - DriftDetector           │ │
│                               │  - PositionMapper          │ │
│                               ├───────────────────────────┤ │
│                               │  Render Layer              │ │
│                               │  - pdf.js canvas 渲染       │ │
│                               │  - 差异高亮覆盖层           │ │
│                               └───────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## 4. 核心模块设计

每个模块单一职责、纯函数为主、可独立单测。

### 4.1 PdfExtractor

**职责**：用 pdf.js 从 PDF 提取带坐标的文本项。

```
输入: PDF 文件 (ArrayBuffer)
输出: TextItem[]
  TextItem = {
    str: string,        // 文本内容
    page: number,       // 页码 (1-based)
    x: number, y: number,
    width: number, height: number,
    fontHeight: number
  }
```

依赖 pdf.js 的 `page.getTextContent()`，将每个 text item 的 transform 矩阵换算为页面坐标。

### 4.2 TextNormalizer

**职责**：将 TextItem[] 拼接为连续文本流，并维护"字符索引 → 原始坐标"的映射表。

```
输入: TextItem[]
输出: {
  text: string,                    // 归一化后的连续文本
  charMap: CharPosition[]          // text 中每个字符对应的 page/x/y/w/h
}
```

归一化规则：
- 合并同行相邻 text item，插入空格
- 折叠连续空白为单个空格
- 保留换行结构以辅助分段（软换行不保留，硬分段保留）

### 4.3 DiffEngine

**职责**：对两个词序列做词级 Myers diff。

```
输入: baseWords: Word[], compareWords: Word[]
      Word = { text: string, charStart: number, charEnd: number }
输出: DiffOp[]
  DiffOp = {
    type: 'equal' | 'insert' | 'delete' | 'replace',
    baseWords: Word[],       // delete/replace/equal 涉及的基准词
    compareWords: Word[]     // insert/replace/equal 涉及的对比词
  }
```

分词由 Intl.Segmenter (granularity: 'word') 完成，中文按词/字切分，英文按词切分。`replace` 由相邻 delete+insert 合并识别。

### 4.4 DriftDetector

**职责**：识别"内容相同但跨页漂移"的块，区别于真正的内容差异。

```
输入: DiffOp[] (含 equal 块) + 两侧 charMap
输出: 在 equal 块上附加 drift 标记
  EqualOp 增加字段: {
    drifted: boolean,        // 该相同块在两 PDF 中是否处于不同页码
    basePage: number,
    comparePage: number
  }
```

逻辑：对每个 `equal` 块，取其在基准与对比 PDF 中的页码；若不一致，标记 `drifted = true`（渲染为黄色"位置漂移"，不计入内容增删改统计）。

### 4.5 PositionMapper

**职责**：将 diff 结果的字符区间通过 charMap 回填为页面高亮矩形，供渲染层画覆盖框。

```
输入: DiffOp[], charMap (两侧)
输出: Highlight[]
  Highlight = {
    side: 'base' | 'compare',
    page: number,
    rects: Rect[],           // 一个差异可能跨多行 → 多个矩形
    diffType: 'insert' | 'delete' | 'replace' | 'drift',
    diffId: string           // 关联导航侧栏
  }
```

## 5. 视图层设计

三种视图通过 shadcn/ui 的 Tabs 切换，共享同一份 diff 结果。

### 5.1 并排双栏 (Side-by-Side)
- 左栏基准 PDF，右栏对比 PDF，pdf.js 渲染每页 canvas
- 差异处在对应坐标画半透明彩色覆盖框
- 滚动同步：以内容锚点（equal 块）对齐，处理跨页漂移导致的滚动错位

### 5.2 统一视图 (Unified / GitHub PR 风格)
- 单栏纯文本流，`+` 绿底表示新增，`-` 红底表示删除，`~` 表示修改
- 漂移块用黄色标注"位置漂移：第 X 页 → 第 Y 页"

### 5.3 叠加标记 (Overlay)
- 只渲染对比 PDF
- 差异处画高亮框；hover 弹出 tooltip 显示基准原文对照

### 5.4 差异导航侧栏
- 列出所有差异项（增/删/改/漂移），点击跳转定位并高亮
- 顶部统计徽章：`+新增 -删除 ~修改 ⇄漂移`

## 6. 颜色语义

| 类型 | 颜色 | 含义 |
|------|------|------|
| insert | 绿色 | 对比 PDF 新增 |
| delete | 红色 | 基准有、对比无 |
| replace | 红→绿 | 修改 |
| drift | 黄色 | 内容相同但跨页漂移（非内容差异） |

## 7. 数据流

```
用户选择两个 PDF
  → PdfExtractor 提取 TextItem[] (x2)
  → TextNormalizer 生成 text + charMap (x2)
  → 分词 → DiffEngine 得到 DiffOp[]
  → DriftDetector 标记漂移
  → PositionMapper 生成 Highlight[]
  → 渲染层根据当前 Tab 展示 + 侧栏统计
```

## 8. 错误处理

- **加密/受保护 PDF**：pdf.js 抛错 → 提示"无法解析受保护的 PDF"
- **扫描件（无文本层）**：提取到的文本为空 → 提示"该 PDF 无可提取文本（可能是扫描件），本工具不支持图片文字对比"
- **超大 PDF**：分页懒渲染（仅渲染视口附近页面），diff 一次性完成（文本量通常可控）
- **两文件页数/内容差异极大**：正常 diff，不做特殊限制

## 9. 测试策略

- **单元测试 (Vitest)**：DiffEngine、TextNormalizer、DriftDetector、PositionMapper 均为纯函数，用构造数据测试
- **集成测试**：用仓库内 `测试合同.pdf` 及其人工修改版本作为 fixture，验证端到端 diff 结果
- **核心逻辑与 UI 解耦**：Core Logic 模块不依赖 React/Tauri，可在 Node 环境直接测试

## 10. 打包与分发

- `tauri build` 产出单个可执行文件（macOS `.app` / Windows `.exe` / Linux binary）
- 免安装：拷贝即用
- 跨平台需分别在对应系统或 CI 上构建

## 11. 目录结构（规划）

```
pdf-compare/
├── src-tauri/          # Rust 外壳
│   ├── src/main.rs
│   └── tauri.conf.json
├── src/                # React 前端
│   ├── core/           # 纯逻辑 (可单测)
│   │   ├── extractor.ts
│   │   ├── normalizer.ts
│   │   ├── diff.ts
│   │   ├── drift.ts
│   │   └── mapper.ts
│   ├── components/     # UI (shadcn/ui)
│   │   ├── views/
│   │   │   ├── SideBySide.tsx
│   │   │   ├── Unified.tsx
│   │   │   └── Overlay.tsx
│   │   └── DiffSidebar.tsx
│   ├── store/          # zustand
│   └── App.tsx
├── tests/
└── docs/
```
