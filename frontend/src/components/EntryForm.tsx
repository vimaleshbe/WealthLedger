import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Gem,
  IndianRupee,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select } from "./ui/select";
import {
  asGoldEntryDetails,
  calculateGoldPurchase,
  goldPurityLabel,
  roundMoney,
} from "../lib/gold";
import type {
  GstMode,
  GoldEntryDetails,
  MakingChargeMode,
  WastageMode,
} from "../lib/gold";
import { isGoldAssetType } from "../lib/assetTypes";
import { formatCurrency, formatNumber, isCashMovementDate, todayISO } from "../lib/utils";
import type {
  AssetType,
  EntryCreate,
  EntryType,
  GoldPurity,
} from "../types";

type EntryFormInitial = Omit<
  Partial<EntryCreate>,
  "cash_value" | "details"
> & {
  cash_value?: number | null;
  details?: Record<string, unknown> | null;
};

interface DiamondRow {
  carats: string;
  ratePerCarat: string;
  value: string;
}

function diamondRowsFromDetails(details: GoldEntryDetails): DiamondRow[] {
  if (details.diamonds?.length) {
    return details.diamonds.map((diamond) => ({
      carats: String(diamond.carats),
      ratePerCarat:
        diamond.rate_per_carat != null
          ? String(diamond.rate_per_carat)
          : "",
      value:
        diamond.rate_per_carat == null && diamond.value != null
          ? String(diamond.value)
          : "",
    }));
  }

  if (details.diamond_carats != null) {
    const carats = details.diamond_carats;
    const rate = details.diamond_rate_per_carat;
    return [
      {
        carats: String(carats),
        ratePerCarat: rate != null ? String(rate) : "",
        value:
          rate == null && details.diamond_value != null
            ? String(details.diamond_value)
            : "",
      },
    ];
  }

  return [{ carats: "", ratePerCarat: "", value: "" }];
}

interface EntryFormProps {
  initial?: EntryFormInitial;
  kind?: EntryType;
  assetType?: AssetType;
  goldPurity?: GoldPurity;
  goldRatePerGram?: number | null;
  availableUnits?: number;
  availableCash?: number;
  onSubmit: (data: EntryCreate) => void;
  onCancel: () => void;
  isEditing?: boolean;
  isSubmitting?: boolean;
}

export default function EntryForm({
  initial,
  kind,
  assetType,
  goldPurity = "22k",
  goldRatePerGram,
  availableUnits,
  availableCash,
  onSubmit,
  onCancel,
  isEditing = false,
  isSubmitting = false,
}: EntryFormProps) {
  const today = todayISO();
  const entryKind: EntryType = kind ?? initial?.entry_type ?? "buy";
  const isSell = entryKind === "sell";
  const isCash = entryKind === "deposit" || entryKind === "withdrawal";
  const isGold = isGoldAssetType(assetType ?? "");
  const isDiamondJewellery = assetType === "diamond_jewellery";
  const isGoldBuy = isGold && entryKind === "buy";
  const isMutualFund = assetType === "mutual_fund";
  const isMutualFundBuy = isMutualFund && entryKind === "buy";
  const initialGoldDetails = asGoldEntryDetails(initial?.details);

  const initialPrice =
    isSell && initial?.units && initial?.cash_value
      ? (initial.cash_value / initial.units).toString()
      : isMutualFundBuy && initial?.units && initial?.value
        ? Number((initial.value / initial.units).toFixed(6)).toString()
        : "";

  const [date, setDate] = useState(initial?.date ?? today);
  const [value, setValue] = useState(
    isSell ? "" : (initial?.value?.toString() ?? ""),
  );
  const [units, setUnits] = useState(initial?.units?.toString() ?? "");
  const [price, setPrice] = useState(initialPrice);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");

  const fallbackGoldRate =
    initial?.units && initial?.value
      ? roundMoney(initial.value / initial.units)
      : null;

  const [goldGrams, setGoldGrams] = useState(
    initial?.units?.toString() ?? "",
  );
  const [goldPricePerGram, setGoldPricePerGram] = useState(
    initialGoldDetails.gold_price_per_gram != null
      ? String(initialGoldDetails.gold_price_per_gram)
      : fallbackGoldRate != null
        ? String(fallbackGoldRate)
        : !isEditing && date === today && goldRatePerGram
          ? String(goldRatePerGram)
          : "",
  );
  const initialWastageMode: WastageMode =
    initialGoldDetails.wastage_mode ??
    (initialGoldDetails.wastage_grams != null
      ? "grams"
      : initialGoldDetails.wastage_amount != null
        ? "amount"
        : "percent");
  const initialWastageValue =
    initialWastageMode === "grams"
      ? initialGoldDetails.wastage_grams
      : initialWastageMode === "amount"
        ? initialGoldDetails.wastage_amount
        : initialGoldDetails.wastage_percent;
  const initialMakingMode: MakingChargeMode =
    initialGoldDetails.making_charge_mode ??
    (initialGoldDetails.making_charge_rate != null ? "per_gram" : "flat");
  const initialMakingValue =
    initialMakingMode === "per_gram"
      ? initialGoldDetails.making_charge_rate
      : initialGoldDetails.making_charge;
  const initialGstMode: GstMode =
    initialGoldDetails.gst_mode ??
    (initialGoldDetails.gst_percent != null ? "percent" : "amount");
  const initialGstValue =
    initialGstMode === "percent"
      ? initialGoldDetails.gst_percent
      : initialGoldDetails.gst_amount;

  const [storeName, setStoreName] = useState(
    initialGoldDetails.store_name ?? "",
  );
  const [goldValue, setGoldValue] = useState(
    initialGoldDetails.gold_value != null
      ? String(initialGoldDetails.gold_value)
      : "",
  );
  const [wastageMode, setWastageMode] =
    useState<WastageMode>(initialWastageMode);
  const [wastageValue, setWastageValue] = useState(
    initialWastageValue != null ? String(initialWastageValue) : "",
  );
  const [makingMode, setMakingMode] =
    useState<MakingChargeMode>(initialMakingMode);
  const [makingValue, setMakingValue] = useState(
    initialMakingValue != null ? String(initialMakingValue) : "",
  );
  const [discount, setDiscount] = useState(
    initialGoldDetails.discount != null
      ? String(initialGoldDetails.discount)
      : "",
  );
  const [gstMode, setGstMode] = useState<GstMode>(initialGstMode);
  const [gstValue, setGstValue] = useState(
    initialGstValue != null ? String(initialGstValue) : "3",
  );
  const [totalPaidOverride, setTotalPaidOverride] = useState(
    initialGoldDetails.total_paid_manual && initialGoldDetails.total_paid != null
      ? String(initialGoldDetails.total_paid)
      : "",
  );
  const [goldPriceTouched, setGoldPriceTouched] = useState(false);
  const [sellPriceTouched, setSellPriceTouched] = useState(false);
  const initialDiamondRows = diamondRowsFromDetails(initialGoldDetails);
  const showDiamondFields =
    isDiamondJewellery ||
    initialDiamondRows.some(
      (diamond) => diamond.carats !== "" || diamond.ratePerCarat !== "",
    );
  const [hasDiamond, setHasDiamond] = useState(showDiamondFields);
  const [diamonds, setDiamonds] = useState<DiamondRow[]>(initialDiamondRows);
  const [settingCharge, setSettingCharge] = useState(
    initialGoldDetails.setting_charge != null
      ? String(initialGoldDetails.setting_charge)
      : "",
  );
  const purchaseIsToday = date === today;

  /**
   * Cash only moves for live transactions (today/yesterday). Backdated
   * purchases are portfolio history and must not debit the cash balance.
   */
  const entryAffectsCash = isCash || isCashMovementDate(date);

  useEffect(() => {
    if (!isGoldBuy || isEditing || goldPriceTouched) return;
    if (purchaseIsToday && goldRatePerGram && goldRatePerGram > 0) {
      setGoldPricePerGram(String(goldRatePerGram));
    } else if (!purchaseIsToday) {
      // A live rate is only valid for a purchase made today. Historical
      // purchases use the rate printed on the invoice.
      setGoldPricePerGram("");
    }
  }, [
    isGoldBuy,
    isEditing,
    goldPriceTouched,
    goldRatePerGram,
    purchaseIsToday,
  ]);

  useEffect(() => {
    if (!isGold || !isSell || isEditing || sellPriceTouched) return;
    if (purchaseIsToday && goldRatePerGram && goldRatePerGram > 0) {
      setPrice(String(goldRatePerGram));
    } else if (!purchaseIsToday) {
      setPrice("");
    }
  }, [
    isGold,
    isSell,
    isEditing,
    sellPriceTouched,
    goldRatePerGram,
    purchaseIsToday,
  ]);

  const updateDiamond = (
    index: number,
    field: "carats" | "ratePerCarat" | "value",
    next: string,
  ) => {
    setDiamonds((current) =>
      current.map((diamond, diamondIndex) =>
        diamondIndex === index ? { ...diamond, [field]: next } : diamond,
      ),
    );
  };

  const addDiamond = () => {
    setDiamonds((current) => [
      ...current,
      { carats: "", ratePerCarat: "", value: "" },
    ]);
  };

  const removeDiamond = (index: number) => {
    setDiamonds((current) =>
      current.length === 1
        ? current
        : current.filter((_, diamondIndex) => diamondIndex !== index),
    );
  };

  const parsedUnits = parseFloat(units);
  const parsedValue = parseFloat(value);
  const parsedPrice = parseFloat(price);
  const computedUnitValue =
    !isNaN(parsedUnits) && !isNaN(parsedPrice) && parsedUnits > 0 && parsedPrice > 0
      ? parsedUnits * parsedPrice
      : 0;

  const parsedGoldGrams = parseFloat(goldGrams);
  const parsedGoldRate = parseFloat(goldPricePerGram) || 0;
  const parsedGoldValue = parseFloat(goldValue) || 0;
  const parsedWastageValue = parseFloat(wastageValue) || 0;
  const parsedMakingValue = parseFloat(makingValue) || 0;
  const parsedSettingCharge = parseFloat(settingCharge) || 0;
  const parsedDiscount = parseFloat(discount) || 0;
  const parsedGstValue = parseFloat(gstValue) || 0;
  const parsedTotalPaid = parseFloat(totalPaidOverride) || 0;
  const parsedDiamonds = diamonds.map((diamond) => ({
    carats: parseFloat(diamond.carats) || 0,
    ratePerCarat: parseFloat(diamond.ratePerCarat) || 0,
    value: parseFloat(diamond.value) || 0,
  }));
  const goldBreakdown =
    isGoldBuy &&
    !isNaN(parsedGoldGrams) &&
    parsedGoldGrams > 0 &&
    (parsedGoldRate > 0 || parsedGoldValue > 0)
      ? calculateGoldPurchase(parsedGoldGrams, parsedGoldRate, {
          storeName,
          goldValue: parsedGoldValue || undefined,
          wastageMode,
          wastageValue: parsedWastageValue,
          makingMode,
          makingValue: parsedMakingValue,
          diamonds: hasDiamond ? parsedDiamonds : [],
          settingCharge: hasDiamond ? parsedSettingCharge : 0,
          discount: parsedDiscount,
          gstMode,
          gstValue: parsedGstValue,
          totalPaid: parsedTotalPaid || undefined,
        })
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!date) {
      setError("Date is required");
      return;
    }
    if (date > today) {
      setError("Date cannot be in the future");
      return;
    }

    if (isGoldBuy) {
      if (isNaN(parsedGoldGrams) || parsedGoldGrams <= 0) {
        setError("Gold weight must be greater than zero");
        return;
      }
      if (parsedGoldRate <= 0 && parsedGoldValue <= 0) {
        setError("Enter the gold rate or the total gold value");
        return;
      }
      if (parsedWastageValue < 0) {
        setError("Wastage cannot be negative");
        return;
      }
      if (parsedMakingValue < 0) {
        setError("Making charge cannot be negative");
        return;
      }
      if (parsedDiscount < 0) {
        setError("Discount cannot be negative");
        return;
      }
      if (parsedGstValue < 0) {
        setError("GST cannot be negative");
        return;
      }
      if (hasDiamond) {
        if (parsedDiamonds.length === 0) {
          setError("Add at least one diamond or turn off the diamond option");
          return;
        }
        for (const [index, diamond] of parsedDiamonds.entries()) {
          if (diamond.carats <= 0) {
            setError(`Diamond ${index + 1} weight must be greater than zero`);
            return;
          }
          if (diamond.ratePerCarat <= 0 && diamond.value <= 0) {
            setError(`Enter the rate or value for diamond ${index + 1}`);
            return;
          }
        }
      }
      if (isNaN(parsedSettingCharge) || parsedSettingCharge < 0) {
        setError("Setting charge cannot be negative");
        return;
      }

      const breakdown = calculateGoldPurchase(parsedGoldGrams, parsedGoldRate, {
        storeName,
        goldValue: parsedGoldValue || undefined,
        wastageMode,
        wastageValue: parsedWastageValue,
        makingMode,
        makingValue: parsedMakingValue,
        diamonds: hasDiamond ? parsedDiamonds : [],
        settingCharge: hasDiamond ? parsedSettingCharge : 0,
        discount: parsedDiscount,
        gstMode,
        gstValue: parsedGstValue,
        totalPaid: parsedTotalPaid || undefined,
      });
      setError("");
      onSubmit({
        date,
        value: breakdown.assetValue,
        units: parsedGoldGrams,
        cash_value: breakdown.totalPaid,
        entry_type: "buy",
        affects_cash: entryAffectsCash,
        details: {
          store_name: breakdown.storeName || undefined,
          gold_price_per_gram: breakdown.pricePerGram ?? undefined,
          gold_value: breakdown.goldValue,
          wastage_mode: breakdown.wastageMode ?? undefined,
          wastage_percent: breakdown.wastagePercent ?? undefined,
          wastage_grams: breakdown.wastageGrams ?? undefined,
          wastage_amount: breakdown.wastageAmount,
          making_charge_mode: breakdown.makingMode ?? undefined,
          making_charge_rate: breakdown.makingRate ?? undefined,
          making_charge: breakdown.makingCharge,
          discount: breakdown.discount,
          gst_mode: gstMode,
          ...(gstMode === "percent"
            ? { gst_percent: parsedGstValue }
            : { gst_amount: parsedGstValue }),
          ...(parsedTotalPaid > 0 ? { total_paid: parsedTotalPaid } : {}),
          purity: goldPurity,
          ...(hasDiamond
            ? {
                diamonds: breakdown.diamonds.map((diamond) => ({
                  carats: diamond.carats,
                  rate_per_carat: diamond.ratePerCarat ?? undefined,
                  value: diamond.value,
                })),
                diamond_carats: breakdown.diamondCarats,
                diamond_gross_value: breakdown.diamondGrossValue,
                diamond_value: breakdown.diamondValue,
                ...(breakdown.settingCharge > 0
                  ? { setting_charge: breakdown.settingCharge }
                  : {}),
              }
            : {}),
        },
        notes: notes.trim() || undefined,
      });
      return;
    }

    if (isSell) {
      if (isNaN(parsedUnits) || parsedUnits <= 0) {
        setError("Units must be greater than zero");
        return;
      }
      if (isNaN(parsedPrice) || parsedPrice <= 0) {
        setError("Sell price must be greater than zero");
        return;
      }
      const saleValue = parsedUnits * parsedPrice;
      setError("");
      onSubmit({
        date,
        value: saleValue,
        units: parsedUnits,
        cash_value: saleValue,
        entry_type: "sell",
        affects_cash: true,
        details: isGold
          ? {
              gold_price_per_gram: parsedPrice,
              gold_value: saleValue,
              total_paid: saleValue,
              purity: goldPurity,
            }
          : undefined,
        notes: notes.trim() || undefined,
      });
      return;
    }

    if (isMutualFundBuy) {
      if (isNaN(parsedUnits) || parsedUnits <= 0) {
        setError("Quantity must be greater than zero");
        return;
      }
      if (isNaN(parsedPrice) || parsedPrice <= 0) {
        setError("Price must be greater than zero");
        return;
      }
      setError("");
      onSubmit({
        date,
        value: parsedUnits * parsedPrice,
        units: parsedUnits,
        entry_type: "buy",
        affects_cash: entryAffectsCash,
        notes: notes.trim() || undefined,
      });
      return;
    }

    if (isNaN(parsedValue) || parsedValue <= 0) {
      setError("Value must be greater than zero");
      return;
    }
    if (!isCash && (isNaN(parsedUnits) || parsedUnits <= 0)) {
      setError("Units must be greater than zero");
      return;
    }

    setError("");
    onSubmit({
      date,
      value: parsedValue,
      units: isCash ? 1 : parsedUnits,
      entry_type: entryKind,
      affects_cash: entryAffectsCash,
      notes: notes.trim() || undefined,
    });
  };

  const hints: Record<EntryType, string> = {
    buy: !entryAffectsCash
      ? "Backdated purchase. It is added to your portfolio history without changing your cash balance."
      : isGold
        ? "Gold and diamond values count in your portfolio. Wastage, making/setting charges and GST are paid from cash."
        : isMutualFund
          ? "Enter units and the price per unit. The purchase amount will be debited from your cash balance."
          : "The purchase amount will be debited from your cash balance.",
    sell: isGold
      ? "The sale proceeds (rate × grams) will be credited to your cash balance."
      : "The sale proceeds will be credited to your cash balance.",
    deposit: "Money will be added to your cash balance.",
    withdrawal: "Money will be removed from your cash balance.",
    interest: "Interest is credited to the asset without increasing invested capital.",
  };

  const submitLabels: Record<EntryType, string> = {
    buy: "Buy",
    sell: "Sell",
    deposit: "Deposit",
    withdrawal: "Withdraw",
    interest: "Add Interest",
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="rounded-lg border border-primary/15 bg-primary/5 px-3.5 py-2.5 text-xs text-muted-foreground">
        {hints[entryKind]}
      </p>

      {(entryKind === "buy" || entryKind === "withdrawal") &&
        availableCash !== undefined &&
        (entryKind !== "buy" || entryAffectsCash) && (
          <p className="text-xs text-muted-foreground">
            Available cash:{" "}
            <span className="font-semibold text-foreground">
              {formatCurrency(availableCash)}
            </span>
          </p>
        )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="entry_date" className="flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
          Date
        </Label>
        <Input
          id="entry_date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      {isGoldBuy ? (
        <>
          <div className="flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3.5 py-2.5 text-xs text-muted-foreground">
            <Gem className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              {goldPurityLabel(goldPurity)} gold ·{" "}
              {!purchaseIsToday
                ? "enter the rate from this purchase invoice"
                : goldRatePerGram
                  ? `current rate ${formatCurrency(goldRatePerGram)}/g`
                  : "enter the invoice rate"}
            </span>
          </div>

          <div className="space-y-2">
            <Label htmlFor="gold_entry_store_name">Store name</Label>
            <Input
              id="gold_entry_store_name"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="e.g. Elite Jewellers"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="gold_entry_grams">Gold weight (grams)</Label>
              <Input
                id="gold_entry_grams"
                type="number"
                step="0.001"
                value={goldGrams}
                onChange={(e) => setGoldGrams(e.target.value)}
                placeholder="e.g. 7.156"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_price">Gold rate (₹/gram)</Label>
              <Input
                id="gold_entry_price"
                type="number"
                step="0.01"
                value={goldPricePerGram}
                onChange={(e) => {
                  setGoldPricePerGram(e.target.value);
                  setGoldPriceTouched(true);
                }}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_value">Gold value (₹)</Label>
              <Input
                id="gold_entry_value"
                type="number"
                step="0.01"
                value={goldValue}
                onChange={(e) => setGoldValue(e.target.value)}
                placeholder="Optional override"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_wastage_mode">Wastage type</Label>
              <Select
                id="gold_entry_wastage_mode"
                value={wastageMode}
                onChange={(e) =>
                  setWastageMode(e.target.value as WastageMode)
                }
              >
                <option value="percent">Percentage</option>
                <option value="grams">Grams</option>
                <option value="amount">Amount (₹)</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_wastage_value">
                Wastage{" "}
                {wastageMode === "percent"
                  ? "(%)"
                  : wastageMode === "grams"
                    ? "(grams)"
                    : "(₹)"}
              </Label>
              <Input
                id="gold_entry_wastage_value"
                type="number"
                step="0.0001"
                value={wastageValue}
                onChange={(e) => setWastageValue(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_making_mode">Making charge type</Label>
              <Select
                id="gold_entry_making_mode"
                value={makingMode}
                onChange={(e) =>
                  setMakingMode(e.target.value as MakingChargeMode)
                }
              >
                <option value="flat">Flat amount</option>
                <option value="per_gram">Per gram</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_making_value">
                Making charge{" "}
                {makingMode === "per_gram" ? "(₹/g)" : "(₹)"}
              </Label>
              <Input
                id="gold_entry_making_value"
                type="number"
                step="0.01"
                value={makingValue}
                onChange={(e) => setMakingValue(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_discount">Discount (₹)</Label>
              <Input
                id="gold_entry_discount"
                type="number"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_gst_mode">GST type</Label>
              <Select
                id="gold_entry_gst_mode"
                value={gstMode}
                onChange={(e) => setGstMode(e.target.value as GstMode)}
              >
                <option value="percent">Percentage</option>
                <option value="amount">Amount (₹)</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_gst_value">
                GST {gstMode === "percent" ? "(%)" : "(₹)"}
              </Label>
              <Input
                id="gold_entry_gst_value"
                type="number"
                step="0.01"
                value={gstValue}
                onChange={(e) => setGstValue(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gold_entry_total_paid">
                Total paid on bill (₹)
              </Label>
              <Input
                id="gold_entry_total_paid"
                type="number"
                step="0.01"
                value={totalPaidOverride}
                onChange={(e) => setTotalPaidOverride(e.target.value)}
                placeholder="Optional override"
              />
            </div>
          </div>

          {showDiamondFields && (
            <label className="flex items-start gap-2.5 rounded-lg border border-border/70 px-3.5 py-3 text-sm">
              <input
                type="checkbox"
                checked={hasDiamond}
                onChange={(event) => setHasDiamond(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <span>
                <span className="font-medium">Add diamond / stone</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Add one line per diamond or stone size. Diamond value counts
                  in the asset; setting charge is paid from cash.
                </span>
              </span>
            </label>
          )}

          {hasDiamond && (
            <div className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Diamonds</p>
                <p className="text-xs text-muted-foreground">
                  Each size can have its own rate per carat.
                </p>
              </div>

              <div className="hidden grid-cols-[1fr_1fr_1fr_auto] gap-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:grid">
                <span>Weight (ct)</span>
                <span>Rate (₹/ct)</span>
                <span>Value (₹)</span>
                <span className="w-9" />
              </div>

              {diamonds.map((diamond, index) => {
                const carats = parseFloat(diamond.carats) || 0;
                const rate = parseFloat(diamond.ratePerCarat) || 0;
                const directValue = parseFloat(diamond.value) || 0;
                return (
                  <div
                    key={index}
                    className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-center"
                  >
                    <Input
                      type="number"
                      step="0.0001"
                      value={diamond.carats}
                      onChange={(event) =>
                        updateDiamond(index, "carats", event.target.value)
                      }
                      placeholder="Weight in ct"
                      aria-label={`Diamond ${index + 1} weight`}
                    />
                    <Input
                      type="number"
                      step="0.01"
                      value={diamond.ratePerCarat}
                      onChange={(event) =>
                        updateDiamond(index, "ratePerCarat", event.target.value)
                      }
                      placeholder="Rate per carat"
                      aria-label={`Diamond ${index + 1} rate`}
                    />
                    <Input
                      type="number"
                      step="0.01"
                      value={diamond.value}
                      onChange={(event) =>
                        updateDiamond(index, "value", event.target.value)
                      }
                      placeholder="Optional"
                      aria-label={`Diamond ${index + 1} value`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeDiamond(index)}
                      disabled={diamonds.length === 1}
                      aria-label={`Remove diamond ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    {carats > 0 && rate > 0 && (
                      <p className="text-xs text-muted-foreground sm:col-span-4">
                        Diamond {index + 1}: {formatCurrency(carats * rate)}
                      </p>
                    )}
                    {carats > 0 && rate <= 0 && directValue > 0 && (
                      <p className="text-xs text-muted-foreground sm:col-span-4">
                        Diamond {index + 1}: {formatCurrency(directValue)}
                      </p>
                    )}
                  </div>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addDiamond}
                >
                  <Plus className="h-4 w-4" />
                  Add another diamond
                </Button>
                <div className="w-full sm:w-52">
                  <Label htmlFor="gold_entry_setting_charge">
                    Diamond setting charge (₹)
                  </Label>
                  <Input
                    id="gold_entry_setting_charge"
                    type="number"
                    step="0.01"
                    value={settingCharge}
                    onChange={(e) => setSettingCharge(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="rounded-lg border border-border/70 bg-muted/20 px-3.5 py-3 text-sm">
            {goldBreakdown ? (
              <dl className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">
                    Gold value
                    {goldBreakdown.pricePerGram
                      ? ` (${parsedGoldGrams} g × ${formatCurrency(
                          goldBreakdown.pricePerGram,
                        )})`
                      : ""}
                  </dt>
                  <dd className="font-semibold tabular-nums">
                    {formatCurrency(goldBreakdown.goldValue)}
                  </dd>
                </div>
                {goldBreakdown.wastageAmount > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">
                      Wastage
                      {goldBreakdown.wastageMode === "percent" &&
                      goldBreakdown.wastagePercent != null
                        ? ` (${goldBreakdown.wastagePercent}%)`
                        : goldBreakdown.wastageMode === "grams" &&
                            goldBreakdown.wastageGrams != null
                          ? ` (${goldBreakdown.wastageGrams} g)`
                          : ""}
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {formatCurrency(goldBreakdown.wastageAmount)}
                    </dd>
                  </div>
                )}
                {goldBreakdown.makingCharge > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Making charge</dt>
                    <dd className="font-medium tabular-nums">
                      {formatCurrency(goldBreakdown.makingCharge)}
                    </dd>
                  </div>
                )}
                {goldBreakdown.diamondCarats > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">
                      Diamonds ({goldBreakdown.diamonds.length} ·{" "}
                      {goldBreakdown.diamondCarats} ct)
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {formatCurrency(goldBreakdown.diamondGrossValue)}
                    </dd>
                  </div>
                )}
                {goldBreakdown.settingCharge > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">
                      Diamond setting charge
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {formatCurrency(goldBreakdown.settingCharge)}
                    </dd>
                  </div>
                )}
                {goldBreakdown.discount > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Discount</dt>
                    <dd className="font-medium tabular-nums text-rose-600 dark:text-rose-400">
                      −{formatCurrency(goldBreakdown.discount)}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">
                    GST
                    {goldBreakdown.gstMode === "percent" &&
                    goldBreakdown.gstPercent != null
                      ? ` (${goldBreakdown.gstPercent}%)`
                      : ""}
                  </dt>
                  <dd className="font-medium tabular-nums">
                    {formatCurrency(goldBreakdown.gstAmount)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-2">
                  <dt className="font-medium">Total paid from cash</dt>
                  <dd className="font-semibold tabular-nums text-primary">
                    {formatCurrency(goldBreakdown.totalPaid)}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-muted-foreground">
                Enter weight and gold price to see the invoice breakdown.
              </p>
            )}
            {goldBreakdown &&
              availableCash !== undefined &&
              goldBreakdown.totalPaid > availableCash && (
                <p className="mt-2 border-t border-destructive/20 pt-2 text-xs text-destructive">
                  Total paid exceeds available cash by{" "}
                  {formatCurrency(goldBreakdown.totalPaid - availableCash)}.
                </p>
              )}
          </div>
        </>
      ) : isSell ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="entry_units">
                {isGold ? "Weight to sell (grams)" : "Units to sell"}
              </Label>
              <Input
                id="entry_units"
                type="number"
                step="0.001"
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                placeholder={isGold ? "e.g. 5" : "Quantity"}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="entry_price">
                {isGold ? "Sell price (₹/gram)" : "Sell price (per unit)"}
              </Label>
              <Input
                id="entry_price"
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value);
                  setSellPriceTouched(true);
                }}
                placeholder={isGold ? "e.g. 13000" : "Price per unit"}
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {availableUnits === undefined
                ? "Loading held units…"
                : `Available: ${formatNumber(availableUnits, 3)}${isGold ? " g" : " units"}`}
            </span>
            {!isEditing && (availableUnits ?? 0) > 0 && (
              <button
                type="button"
                className="font-semibold text-primary hover:underline"
                onClick={() => setUnits(String(availableUnits))}
              >
                Sell all
              </button>
            )}
          </div>
          <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-3 text-sm">
            <span className="flex items-center gap-2 font-medium text-muted-foreground">
              <IndianRupee className="h-4 w-4" />
              Sale value
            </span>
            <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(computedUnitValue)}
            </span>
          </div>
        </>
      ) : isMutualFundBuy ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="entry_units">Units / Quantity</Label>
              <Input
                id="entry_units"
                type="number"
                step="0.001"
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                placeholder="Quantity purchased"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="entry_price">Price (per unit)</Label>
              <Input
                id="entry_price"
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Price per unit"
              />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 px-3.5 py-3 text-sm">
            <span className="flex items-center gap-2 font-medium text-muted-foreground">
              <IndianRupee className="h-4 w-4" />
              Purchase value
            </span>
            <span className="font-semibold tabular-nums text-primary">
              {formatCurrency(computedUnitValue)}
            </span>
          </div>
        </>
      ) : (
        <div className={isCash ? "space-y-2" : "grid gap-4 sm:grid-cols-2"}>
          <div className="space-y-2">
            <Label htmlFor="entry_value">
              {isCash ? "Amount (INR)" : "Value (INR)"}
            </Label>
            <Input
              id="entry_value"
              type="number"
              step="0.01"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={isCash ? "Amount" : "Total value"}
              autoFocus
            />
          </div>
          {!isCash && (
            <div className="space-y-2">
              <Label htmlFor="entry_units">Units / Quantity</Label>
              <Input
                id="entry_units"
                type="number"
                step="0.001"
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                placeholder="Quantity held"
              />
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="entry_notes">Notes</Label>
        <Input
          id="entry_notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional notes"
        />
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-border/60 pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting}
          className={isSell ? "bg-emerald-600 hover:bg-emerald-700" : undefined}
        >
          {isSubmitting
            ? "Saving…"
            : isEditing
              ? "Save Changes"
              : submitLabels[entryKind]}
        </Button>
      </div>
    </form>
  );
}
