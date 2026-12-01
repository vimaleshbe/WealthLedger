import { describe, expect, it } from "vitest";
import {
  calculateGoldPurchase,
  goldPurityLabel,
  normalizeGoldPurity,
} from "./gold";

describe("gold purity", () => {
  it("accepts all supported purities", () => {
    expect(normalizeGoldPurity("14k")).toBe("14k");
    expect(normalizeGoldPurity("18k")).toBe("18k");
    expect(normalizeGoldPurity("22k")).toBe("22k");
    expect(normalizeGoldPurity("24k")).toBe("24k");
    expect(goldPurityLabel("18k")).toBe("18K");
  });

  it("falls back to 22K for legacy values", () => {
    expect(normalizeGoldPurity(undefined)).toBe("22k");
    expect(normalizeGoldPurity("unknown")).toBe("22k");
  });
});

describe("calculateGoldPurchase", () => {
  it("keeps the existing invoice totals without a diamond", () => {
    const breakdown = calculateGoldPurchase(10, 12_815, {
      wastageMode: "percent",
      wastageValue: 8,
      gstMode: "percent",
      gstValue: 3,
    });

    expect(breakdown.goldValue).toBe(128_150);
    expect(breakdown.wastageAmount).toBe(10_252);
    expect(breakdown.gstAmount).toBe(4_152.06);
    expect(breakdown.totalPaid).toBe(142_554.06);
    expect(breakdown.diamondValue).toBe(0);
  });

  it("supports making charge per gram on net gold weight", () => {
    const breakdown = calculateGoldPurchase(7.156, 11_111, {
      wastageMode: "grams",
      wastageValue: 1.145,
      makingMode: "per_gram",
      makingValue: 2_000,
      gstMode: "percent",
      gstValue: 3,
    });

    expect(breakdown.goldValue).toBe(79_510.32);
    expect(breakdown.wastageAmount).toBe(12_722.1);
    expect(breakdown.makingCharge).toBe(14_312);
  });

  it("supports direct gold value with optional calculations", () => {
    const breakdown = calculateGoldPurchase(7.156, null, {
      goldValue: 79_510.32,
      wastageMode: "amount",
      wastageValue: 12_722.1,
      makingMode: "flat",
      makingValue: 14_312,
      gstMode: "amount",
      gstValue: 4_570.54,
    });

    expect(breakdown.pricePerGram).toBeNull();
    expect(breakdown.goldValue).toBe(79_510.32);
    expect(breakdown.makingCharge).toBe(14_312);
    expect(breakdown.gstAmount).toBe(4_570.54);
  });

  it("supports multiple diamonds with different per-carat rates", () => {
    const breakdown = calculateGoldPurchase(10, 12_815, {
      wastageMode: "percent",
      wastageValue: 8,
      gstMode: "percent",
      gstValue: 3,
      diamonds: [
        { carats: 0.2, ratePerCarat: 100_000 },
        { carats: 0.5, ratePerCarat: 200_000 },
      ],
    });

    expect(breakdown.diamonds).toHaveLength(2);
    expect(breakdown.diamondCarats).toBe(0.7);
    expect(breakdown.diamondGrossValue).toBe(120_000);
    expect(breakdown.gstAmount).toBe(7_752.06);
    expect(breakdown.totalPaid).toBe(266_154.06);
  });

  it("applies a discount before GST and an optional total-paid override", () => {
    const breakdown = calculateGoldPurchase(7.156, 11_111, {
      wastageMode: "grams",
      wastageValue: 1.145,
      makingMode: "per_gram",
      makingValue: 2_000,
      diamonds: [
        { carats: 0.65, ratePerCarat: 75_000 },
        { carats: 0.33, ratePerCarat: 375 },
        { carats: 0.49, ratePerCarat: 375 },
      ],
      discount: 3_250.01,
      gstMode: "percent",
      gstValue: 3,
      totalPaid: 156_922.01,
    });

    expect(breakdown.assetValue).toBe(125_317.81);
    expect(breakdown.diamondValue).toBe(45_807.49);
    expect(breakdown.totalPaid).toBe(156_922.01);
  });
});
