import { describe, it, expect } from "vitest";
import { alignPages, type PageMapping } from "../../src/core/align";
import type { TextItem } from "../../src/core/types";

const it1 = (str: string, page: number, x = 0): TextItem => ({
  str,
  page,
  x,
  y: 100,
  width: str.length * 5,
  height: 10,
});

describe("alignPages", () => {
  it("returns null for empty input", () => {
    expect(alignPages([], [])).toBeNull();
    expect(alignPages([], [it1("a", 1)])).toBeNull();
  });

  it("returns null for completely different documents", () => {
    const base = [it1("abcdefghijklmn", 1), it1("opqrstuvwxyz", 2)];
    const cmp = [it1("1234567890一二三", 1), it1("四五六七八九十", 2)];
    expect(alignPages(base, cmp)).toBeNull();
  });

  it("matches identical single-page documents", () => {
    const base = [it1("甲方义务条款", 1)];
    const cmp = [it1("甲方义务条款", 1)];
    const res = alignPages(base, cmp);
    expect(res).not.toBeNull();
    expect(res!.length).toBe(1);
    expect(res![0]).toMatchObject({ basePage: 1, comparePage: 1, label: "match" });
    expect(res![0].similarity).toBeGreaterThan(0.9);
  });

  it("inserts gap when compare has extra page in middle", () => {
    const base = [
      it1("买卖双方兹就下列货物之交易，议定买卖条件如下", 1),
      it1("违约方应赔偿守约方因此遭受之一切损失", 2),
    ];
    const cmp = [
      it1("买卖双方兹就下列货物之交易，议定买卖条件如下", 1),
      it1("乙方应于每月五日前提出采购计划书供甲方核备", 2),
      it1("违约方应赔偿守约方因此遭受之一切损失", 3),
    ];
    const res = alignPages(base, cmp);
    expect(res).not.toBeNull();
    const addedRow = res!.find((r) => r.label === "added");
    expect(addedRow).toBeDefined();
    expect(addedRow!.comparePage).toBe(2);
    expect(addedRow!.basePage).toBe(0);
  });

  it("inserts gap when base has extra page at end", () => {
    const base = [
      it1("甲方应于签约后三日内支付定金新台币拾万元整", 1),
      it1("乙方应于收受定金后三十日内交付全部货物", 2),
      it1("本合约一式两份双方各执一份为凭", 3),
    ];
    const cmp = [
      it1("甲方应于签约后三日内支付定金新台币拾万元整", 1),
      it1("本合约一式两份双方各执一份为凭", 2),
    ];
    const res = alignPages(base, cmp);
    expect(res).not.toBeNull();
    const removedRow = res!.find((r) => r.label === "removed");
    expect(removedRow).toBeDefined();
    expect(removedRow!.basePage).toBe(2);
    expect(removedRow!.comparePage).toBe(0);
  });

  it("handles same page count with shifted content", () => {
    const base = [it1("甲方签字盖章页确认无误", 1), it1("合同正文第一页条款明细如下所列", 2)];
    const cmp = [it1("合同正文第一页条款明细如下所列", 1), it1("甲方签字盖章页确认无误", 2)];
    const res = alignPages(base, cmp);
    expect(res).not.toBeNull();
  });
});
