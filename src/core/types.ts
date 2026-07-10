export interface TextItem {
  str: string;
  page: number;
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
  charMap: CharPosition[];
}

export interface Word {
  text: string;
  charStart: number;
  charEnd: number;
}

export type DiffType = "equal" | "insert" | "delete" | "replace";

export interface DiffOp {
  type: DiffType;
  baseWords: Word[];
  compareWords: Word[];
  drifted?: boolean;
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
