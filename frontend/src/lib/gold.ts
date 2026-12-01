import type { GoldPurity } from "../types";

export const GOLD_PURITIES: {
  value: GoldPurity;
  label: string;
  purityMark: string;
}[] = [
  { value: "14k", label: "14K", purityMark: "585" },
  { value: "18k", label: "18K", purityMark: "750" },
  { value: "22k", label: "22K", purityMark: "916" },
  { value: "24k", label: "24K", purityMark: "999" },
];

export function normalizeGoldPurity(value: unknown): GoldPurity {
  const text = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(" ", "")
    .replace("kt", "k")
    .replace("carat", "k");

  if (["14", "14k", "585"].includes(text)) return "14k";
  if (["18", "18k", "750"].includes(text)) return "18k";
  if (["24", "24k", "999"].includes(text)) return "24k";
  return "22k";
}

export function goldPurityLabel(value: unknown): string {
  return normalizeGoldPurity(value).toUpperCase();
}

export function goldPurityMark(value: unknown): string {
  return GOLD_PURITIES.find(
    (item) => item.value === normalizeGoldPurity(value),
  )!.purityMark;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export type WastageMode = "percent" | "grams" | "amount";
export type MakingChargeMode = "flat" | "per_gram";
export type GstMode = "percent" | "amount";

export interface GoldDiamondItem {
  carats: number;
  ratePerCarat?: number;
  value?: number;
}

export interface GoldDiamondLine {
  carats: number;
  ratePerCarat: number | null;
  value: number;
}

export interface GoldPurchaseCharges {
  storeName?: string;
  goldValue?: number;
  wastageMode?: WastageMode;
  wastageValue?: number;
  makingMode?: MakingChargeMode;
  makingValue?: number;
  diamonds?: GoldDiamondItem[];
  settingCharge?: number;
  discount?: number;
  gstMode?: GstMode;
  gstValue?: number;
  totalPaid?: number;
}

export interface GoldPurchaseBreakdown {
  grams: number;
  pricePerGram: number | null;
  storeName: string;
  goldValue: number;
  wastageMode: WastageMode | null;
  wastagePercent: number | null;
  wastageGrams: number | null;
  wastageAmount: number;
  makingMode: MakingChargeMode | null;
  makingRate: number | null;
  makingCharge: number;
  settingCharge: number;
  diamonds: GoldDiamondLine[];
  diamondCarats: number;
  diamondGrossValue: number;
  diamondValue: number;
  discount: number;
  assetValue: number;
  gstMode: GstMode | null;
  gstPercent: number | null;
  gstAmount: number;
  totalPaid: number;
}

export function calculateGoldPurchase(
  grams: number,
  pricePerGram: number | null,
  charges?: GoldPurchaseCharges,
): GoldPurchaseBreakdown {
  const directGoldValue = charges?.goldValue;
  const rate = pricePerGram && pricePerGram > 0 ? pricePerGram : null;
  const goldValue = roundMoney(
    directGoldValue && directGoldValue > 0
      ? directGoldValue
      : rate
        ? grams * rate
        : 0,
  );
  const effectiveRate =
    rate ?? (grams > 0 && goldValue > 0 ? goldValue / grams : null);

  let wastageAmount = 0;
  let wastagePercent: number | null = null;
  let wastageGrams: number | null = null;
  const wastageValue = charges?.wastageValue ?? 0;
  if (charges?.wastageMode === "percent" && wastageValue > 0) {
    wastageAmount = roundMoney((goldValue * wastageValue) / 100);
    wastagePercent = wastageValue;
  } else if (charges?.wastageMode === "grams" && wastageValue > 0) {
    wastageGrams = wastageValue;
    wastageAmount = roundMoney(
      wastageValue * (effectiveRate ?? 0),
    );
  } else if (charges?.wastageMode === "amount" && wastageValue > 0) {
    wastageAmount = roundMoney(wastageValue);
  }
  if (wastagePercent === null && goldValue > 0 && wastageAmount > 0) {
    wastagePercent = Number(
      ((wastageAmount / goldValue) * 100).toFixed(3),
    );
  }
  if (wastageGrams === null && effectiveRate && wastageAmount > 0) {
    wastageGrams = Number((wastageAmount / effectiveRate).toFixed(4));
  }

  let makingCharge = 0;
  let makingRate: number | null = null;
  const makingValue = charges?.makingValue ?? 0;
  if (charges?.makingMode === "per_gram" && makingValue > 0) {
    makingRate = makingValue;
    makingCharge = roundMoney(makingValue * grams);
  } else if (charges?.makingMode === "flat" && makingValue > 0) {
    makingCharge = roundMoney(makingValue);
  }

  const settingCharge = roundMoney(charges?.settingCharge ?? 0);
  const diamonds: GoldDiamondLine[] = (charges?.diamonds ?? [])
    .filter((diamond) => diamond.carats > 0)
    .map((diamond) => {
      const ratePerCarat =
        diamond.ratePerCarat && diamond.ratePerCarat > 0
          ? diamond.ratePerCarat
          : null;
      const value = roundMoney(
        ratePerCarat
          ? diamond.carats * ratePerCarat
          : (diamond.value ?? 0),
      );
      return { carats: diamond.carats, ratePerCarat, value };
    })
    .filter((diamond) => diamond.value > 0);
  const diamondCarats = Number(
    diamonds.reduce((sum, diamond) => sum + diamond.carats, 0).toFixed(4),
  );
  const diamondGrossValue = roundMoney(
    diamonds.reduce((sum, diamond) => sum + diamond.value, 0),
  );
  const discount = roundMoney(charges?.discount ?? 0);
  const diamondValue = roundMoney(
    Math.max(diamondGrossValue - discount, 0),
  );

  const taxable = Math.max(
    roundMoney(
      goldValue +
        wastageAmount +
        makingCharge +
        settingCharge +
        diamondGrossValue -
        discount,
    ),
    0,
  );
  const gstValue = charges?.gstValue ?? 0;
  const gstPercent =
    charges?.gstMode === "percent" ? gstValue : null;
  const gstAmount =
    charges?.gstMode === "amount"
      ? roundMoney(gstValue)
      : roundMoney((taxable * (gstValue || 0)) / 100);
  const totalPaid = roundMoney(
    charges?.totalPaid && charges.totalPaid > 0
      ? charges.totalPaid
      : taxable + gstAmount,
  );

  return {
    grams,
    pricePerGram: rate,
    storeName: charges?.storeName?.trim() ?? "",
    goldValue,
    wastageMode: charges?.wastageMode ?? null,
    wastagePercent,
    wastageGrams,
    wastageAmount,
    makingMode: charges?.makingMode ?? null,
    makingRate,
    makingCharge,
    settingCharge,
    diamonds,
    diamondCarats,
    diamondGrossValue,
    diamondValue,
    discount,
    assetValue: roundMoney(
      Math.max(goldValue + diamondGrossValue - discount, 0),
    ),
    gstMode: charges?.gstMode ?? null,
    gstPercent,
    gstAmount,
    totalPaid,
  };
}

export interface GoldDiamondEntry {
  carats: number;
  rate_per_carat?: number;
  value: number;
}

export interface GoldEntryDetails {
  store_name?: string;
  gold_price_per_gram?: number;
  gold_value?: number;
  wastage_mode?: WastageMode;
  wastage_percent?: number;
  wastage_grams?: number;
  wastage_amount?: number;
  making_charge_mode?: MakingChargeMode;
  making_charge_rate?: number;
  making_charge?: number;
  diamonds?: GoldDiamondEntry[];
  diamond_carats?: number;
  diamond_rate_per_carat?: number;
  diamond_gross_value?: number;
  diamond_value?: number;
  discount?: number;
  setting_charge?: number;
  gst_mode?: GstMode;
  gst_percent?: number;
  gst_amount?: number;
  total_paid?: number;
  total_paid_manual?: boolean;
  purity?: GoldPurity;
}

export function asGoldEntryDetails(
  value: Record<string, unknown> | null | undefined,
): GoldEntryDetails {
  return (value ?? {}) as GoldEntryDetails;
}
