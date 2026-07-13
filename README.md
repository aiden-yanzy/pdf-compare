# PDF 对比

一个基于 Tauri + React 的桌面端 PDF 差异对比工具。支持三种视图模式：同步滚动并排、分页统一、叠加标注。

## 功能

### 三种对比视图

| 视图 | 说明 |
|------|------|
| **并排** | 单一滚动条，基准和对比 PDF 按页配对同行显示。页面级对齐算法自动处理增减页——多出的页插入空白占位，保证相同内容对齐。 |
| **统一** | 全文 diff 结果按页分组展示。相同内容正常显示，删除线 (~~红色~~)、新增 (绿色)、修改 (橙色箭头)、漂移 (蓝色背景) 一目了然。点击任意差异块可同步定位到其他视图。 |
| **叠加** | 在对比 PDF 上叠加半透明颜色标注。新增 (绿色)、修改 (橙色)、漂移 (蓝色)。删除内容仅在并排视图可见。 |

### 差异检测

- **全文词级 diff** — 整份文档拼接后做 LCS 词级比对，非逐页独立 diff
- **跨页漂移检测** — 识别"内容相同但页号不同"的段落（例如合同增删条款导致整段后移一页）
- **空白归一化** — 连续多空白合并、非断行空格忽略，消除 pdf.js 提取差异导致的误判
- **页面序列对齐** — Jaccard 相似度 + Needleman-Wunsch 全局对齐，自动为增减页插入占位

### 差异类型

| 类型 | 含义 | 颜色 |
|------|------|------|
| **新增 (insert)** | 仅存在于对比 PDF | 绿色 |
| **删除 (delete)** | 仅存在于基准 PDF | 红色 |
| **修改 (replace)** | 两版均有但内容不同 | 橙色 |
| **漂移 (drift)** | 内容相同但页号不同 | 蓝色 |

## 技术栈

- **前端**: React 19 + TypeScript + Tailwind 4 + Zustand
- **PDF 渲染**: pdf.js 6.1 (Mozilla)
- **桌面框架**: Tauri 2 (Rust)
- **UI 组件**: Radix UI (tabs, scroll-area, tooltip)
- **构建**: Vite 7 + Vitest

## 项目结构

```
src/
├── core/                   # 核心 diff 引擎 (零依赖)
│   ├── types.ts            # TextItem, DiffOp, Highlight 等类型
│   ├── extractor.ts        # 从 pdf.js 提取文字及位置
│   ├── normalizer.ts       # 文本拼接 + 空白归一化 + charMap
│   ├── tokenizer.ts        # Intl.Segmenter 分词器
│   ├── diff.ts             # LCS 词级 diff 算法
│   ├── drift.ts            # 跨页漂移检测 + 页码标注
│   ├── align.ts            # Jaccard + Needleman-Wunsch 页面对齐
│   ├── mapper.ts           # diff 结果 → 可视化高亮矩形
│   └── pipeline.ts         # 主流程编排
├── components/
│   ├── views/
│   │   ├── SyncedPairView.tsx  # 并排视图（页面配对）
│   │   ├── UnifiedView.tsx     # 统一视图（按页分段）
│   │   └── OverlayView.tsx     # 叠加视图（对比 PDF 标注）
│   ├── PdfCanvas.tsx           # PDF 页面 + SVG 高亮层
│   ├── PdfPages.tsx            # 多页渲染容器
│   ├── DiffSidebar.tsx         # 差异列表侧栏
│   └── UploadPanel.tsx         # 文件上传面板
├── store/useCompareStore.ts   # Zustand 全局状态
├── lib/pdfLoader.ts            # pdf.js 加载封装
└── App.tsx                     # 主布局
```

## Diff 引擎架构

```
TextItem[] (原始提取文字项)
    │
    ▼
NormalizedDoc (拼接全文 + 空白归一化 + 逐字位置映射)
    │
    ▼
Word[] (Intl.Segmenter 分词)
    │
    ▼
diffWords() (LCS 词级比对 → DiffOp[])
    │
    ├── markDrift() (标注跨页漂移 + 所有 ops 附加页码)
    │
    ├── mapHighlights() (DiffOp[] → Highlight[]，含矩形坐标)
    │
    └── alignPages() (Jaccard 页面相似度 + NW 序列对齐 → PageMapping[])
         ↑
         仅在相似度 ≥40% 时启用，否则回退 N↔N
```

## 页面对齐详解

并排视图中，基准第 N 页与对比第 N 页默认同行。但当合同有条款增减时，内容可能整体偏移一页或多页——此时需插入空白占位保持匹配。

算法：
1. 每页提取 CJK bigram + ASCII 单词作为 token 集合
2. 计算基准每页与对比每页的 Jaccard 相似度矩阵
3. 运行带约束的 Needleman-Wunsch 全局序列对齐（搜索窗口 ±3 行）
4. 回溯得到最优页面配对序列，gap 处插入空白占位

安全门：仅当基准 ≥40% 的页面在对比中找到相似度 ≥0.3 的匹配时才启用对齐。若两份文档差异过大（完全不同的合同），回退到 N↔N 显示。

## 本地开发

```bash
# 安装依赖
npm install

# 启动开发服务器 (仅 Web 端)
npm run dev

# 启动完整 Tauri 应用 (含 Rust 后端)
npm run tauri dev

# 运行测试
npm test

# 监听模式
npm run test:watch
```

## 构建

```bash
npm run tauri build
```

构建产物：
- macOS: `src-tauri/target/release/bundle/macos/PDF对比.app`
- DMG: `src-tauri/target/release/bundle/dmg/PDF对比_0.1.0_aarch64.dmg`

## 已知限制

- 依赖 pdf.js 文字提取，某些内嵌字体可能导致提取失败（控制台 Warn: `N.font.name is null`）
- 叠加视图仅显示对比 PDF 侧的高亮，删除内容（仅存在于基准 PDF）在叠加下不可见
- 页面级对齐依赖 Jaccard 阈值 0.3，极短页面（<20 token）可能误匹配
