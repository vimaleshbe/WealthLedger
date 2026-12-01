import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Gem,
  IndianRupee,
  Layers3,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select } from "./ui/select";
import AssetTypeSelect from "./AssetTypeSelect";
import { useGoldRates } from "../api/gold";
import { useOwners } from "../api/owners";
import { useSymbolSearch } from "../api/search";
import { formatCategory } from "../lib/categories";
import {
  getAssetTypeLabel,
  isGoldAssetType,
  SELECTABLE_ASSET_TYPES,
} from "../lib/assetTypes";
import {
  GOLD_PURITIES,
  calculateGoldPurchase,
  goldPurityLabel,
  normalizeGoldPurity,
} from "../lib/gold";
import type {
  GstMode,
  MakingChargeMode,
  WastageMode,
} from "../lib/gold";
import {
  cn,
  formatCurrency,
  formatRelativeTime,
  isCashMovementDate,
  todayISO,
} from "../lib/utils";
import type { AssetCreate, AssetType, GoldPurity } from "../types";

interface AssetFormProps {
  initial?: Partial<AssetCreate> & { gold_purity?: GoldPurity | null };
  onSubmit: (data: AssetCreate) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

const SEARCHABLE_TYPES: AssetType[] = [
  "stock",
  "mutual_fund",
  "liquid_fund",
  "arbitrage_fund",
];
const REAL_ESTATE_TYPE: AssetType = "real_estate";
const WIZARD_STEPS = ["Type", "Details", "Holding", "Review"] as const;

interface InitialEntry {
  date: string;
  value: number;
  units: number;
  cash_value?: number;
  details?: Record<string, unknown>;
}

export default function AssetForm({
  initial,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: AssetFormProps) {
  const isEditing = !!initial?.name;
  const today = todayISO();
  const { data: ownersData } = useOwners();
  const owners = (ownersData?.owners ?? []).map((owner) => owner.name);

  const [owner, setOwner] = useState(initial?.owner ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [assetType, setAssetType] = useState<AssetType>(initial?.asset_type ?? "stock");
  const [symbol, setSymbol] = useState(initial?.symbol ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [initialDate, setInitialDate] = useState(initial?.initial_date ?? today);
  const [initialValue, setInitialValue] = useState(initial?.initial_value?.toString() ?? "");
  const [initialUnits, setInitialUnits] = useState(initial?.initial_units?.toString() ?? "");
  const [error, setError] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [step, setStep] = useState(1);
  const [typeChosen, setTypeChosen] = useState(isEditing);

  // Real estate specific fields
  const initialDetails = (initial?.details ?? {}) as Record<string, unknown>;
  const [price, setPrice] = useState((initialDetails.price as string) ?? "");
  const [documentation, setDocumentation] = useState(
    (initialDetails.documentation as string) ?? "",
  );
  const [broker, setBroker] = useState((initialDetails.broker as string) ?? "");

  // Physical gold specific fields
  const [purity, setPurity] = useState<GoldPurity>(
    normalizeGoldPurity(initial?.gold_purity ?? initialDetails.purity),
  );
  const [storeName, setStoreName] = useState("");
  const [goldPricePerGram, setGoldPricePerGram] = useState("");
  const [goldValue, setGoldValue] = useState("");
  const [goldPriceTouched, setGoldPriceTouched] = useState(false);
  const [wastageMode, setWastageMode] = useState<WastageMode>("percent");
  const [wastageValue, setWastageValue] = useState("0");
  const [makingMode, setMakingMode] = useState<MakingChargeMode>("flat");
  const [makingValue, setMakingValue] = useState("");
  const [discount, setDiscount] = useState("");
  const [gstMode, setGstMode] = useState<GstMode>("percent");
  const [gstValue, setGstValue] = useState("3");
  const [totalPaidOverride, setTotalPaidOverride] = useState("");
  const [hasDiamond, setHasDiamond] = useState(false);
  const [diamonds, setDiamonds] = useState([
    { carats: "", ratePerCarat: "", value: "" },
  ]);
  const [settingCharge, setSettingCharge] = useState("");

  const isGold = isGoldAssetType(assetType);
  const isDiamondJewellery = assetType === "diamond_jewellery";
  const purchaseIsToday = initialDate === today;
  const goldRates = useGoldRates(isGold && !isEditing);

  useEffect(() => {
    if (!owner && owners.length > 0) {
      setOwner(owners[0]);
    }
  }, [owner, owners]);
  const currentGoldRate = goldRates.data?.rates[purity];

  useEffect(() => {
    if (!isGold || isEditing || goldPriceTouched) return;
    if (purchaseIsToday && currentGoldRate?.price_per_gram) {
      setGoldPricePerGram(String(currentGoldRate.price_per_gram));
    } else if (!purchaseIsToday) {
      // Live rates are only meaningful for a purchase made today. Past
      // purchases must use the rate printed on the invoice.
      setGoldPricePerGram("");
    }
  }, [
    isGold,
    isEditing,
    goldPriceTouched,
    currentGoldRate,
    purchaseIsToday,
  ]);

  const searchType =
    assetType === "stock"
      ? "stock"
      : SEARCHABLE_TYPES.includes(assetType)
        ? "mutual_fund"
        : undefined;
  const { data: searchData, isLoading: searchLoading } = useSymbolSearch(
    symbol,
    searchType,
  );

  const suggestions = searchData?.results ?? [];

  useEffect(() => {
    if (assetType === REAL_ESTATE_TYPE) {
      const p = parseFloat(price) || 0;
      const d = parseFloat(documentation) || 0;
      const b = parseFloat(broker) || 0;
      const total = p + d + b;
      if (total > 0) {
        setInitialValue(total.toString());
      }
      if (!initialUnits) {
        setInitialUnits("1");
      }
    }
  }, [price, documentation, broker, assetType, initialUnits]);

  const goldGrams = parseFloat(initialUnits);
  const goldRate = parseFloat(goldPricePerGram) || 0;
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
    !isNaN(goldGrams) &&
    goldGrams > 0 &&
    (goldRate > 0 || parsedGoldValue > 0)
      ? calculateGoldPurchase(goldGrams, goldRate, {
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

  const handleAssetTypeChange = (type: AssetType) => {
    const wasGold = isGoldAssetType(assetType);
    setAssetType(type);
    setTypeChosen(true);
    setError("");
    setSymbol("");
    setShowSuggestions(false);
    if (type !== REAL_ESTATE_TYPE) {
      setPrice("");
      setDocumentation("");
      setBroker("");
    }
    if (!isGoldAssetType(type)) {
      setPurity("22k");
      setStoreName("");
      setGoldPricePerGram("");
      setGoldValue("");
      setWastageMode("percent");
      setWastageValue("0");
      setMakingMode("flat");
      setMakingValue("");
      setDiscount("");
      setGstMode("percent");
      setGstValue("3");
      setTotalPaidOverride("");
      setGoldPriceTouched(false);
      setHasDiamond(false);
      setDiamonds([{ carats: "", ratePerCarat: "", value: "" }]);
      setSettingCharge("");
    } else if (type !== "diamond_jewellery") {
      setHasDiamond(false);
      setDiamonds([{ carats: "", ratePerCarat: "", value: "" }]);
      setSettingCharge("");
    }
    if (isGoldAssetType(type) || wasGold) {
      setInitialValue("");
      setInitialUnits("");
    }
  };

  const handlePurityChange = (value: GoldPurity) => {
    setPurity(value);
    setGoldPriceTouched(false);
    const rate = goldRates.data?.rates[value];
    setGoldPricePerGram(
      purchaseIsToday && rate ? String(rate.price_per_gram) : "",
    );
  };

  const updateDiamond = (
    index: number,
    field: "carats" | "ratePerCarat" | "value",
    value: string,
  ) => {
    setDiamonds((current) =>
      current.map((diamond, diamondIndex) =>
        diamondIndex === index ? { ...diamond, [field]: value } : diamond,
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

  const handleSymbolChange = (value: string) => {
    setSymbol(value);
    setShowSuggestions(true);
  };

  const handleSelectSuggestion = (selectedSymbol: string, selectedName: string) => {
    setSymbol(selectedSymbol);
    if (!name.trim()) {
      setName(selectedName);
    }
    setShowSuggestions(false);
  };

  const wantsInitialEntry = () => {
    if (isGold) {
      // The live rate is prefilled, so the weight (or a diamond) means that
      // the user intended to record an opening purchase.
      return initialUnits.trim() !== "" || hasDiamond;
    }
    return (
      initialValue.trim() !== "" ||
      (assetType !== REAL_ESTATE_TYPE && initialUnits.trim() !== "")
    );
  };

  const validateInitialEntry = (): InitialEntry | null => {
    if (isEditing) return null;

    if (!initialDate) {
      setError("Please select a date for the initial entry");
      return null;
    }

    if (isGold) {
      if (isNaN(goldGrams) || goldGrams <= 0) {
        setError("Gold weight must be greater than zero");
        return null;
      }
      if (goldRate <= 0 && parsedGoldValue <= 0) {
        setError("Enter the gold rate or the total gold value");
        return null;
      }
      if (parsedWastageValue < 0) {
        setError("Wastage cannot be negative");
        return null;
      }
      if (parsedMakingValue < 0) {
        setError("Making charge cannot be negative");
        return null;
      }
      if (parsedDiscount < 0) {
        setError("Discount cannot be negative");
        return null;
      }
      if (parsedGstValue < 0) {
        setError("GST cannot be negative");
        return null;
      }
      if (hasDiamond) {
        if (parsedDiamonds.length === 0) {
          setError("Add at least one diamond or turn off the diamond option");
          return null;
        }
        for (const [index, diamond] of parsedDiamonds.entries()) {
          if (diamond.carats <= 0) {
            setError(`Diamond ${index + 1} weight must be greater than zero`);
            return null;
          }
          if (diamond.ratePerCarat <= 0 && diamond.value <= 0) {
            setError(
              `Enter the rate or value for diamond ${index + 1}`,
            );
            return null;
          }
        }
      }
      if (isNaN(parsedSettingCharge) || parsedSettingCharge < 0) {
        setError("Setting charge cannot be negative");
        return null;
      }
      if (initialDate > today) {
        setError("Initial date cannot be in the future");
        return null;
      }

      const breakdown = calculateGoldPurchase(goldGrams, goldRate, {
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
      return {
        date: initialDate,
        value: breakdown.assetValue,
        units: goldGrams,
        cash_value: breakdown.totalPaid,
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
          purity,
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
      };
    }

    const val = parseFloat(initialValue);
    const qty = assetType === REAL_ESTATE_TYPE ? 1 : parseFloat(initialUnits);

    if (isNaN(val) || val <= 0) {
      setError("Initial value must be greater than zero");
      return null;
    }
    if (isNaN(qty) || qty <= 0) {
      setError("Initial units must be greater than zero");
      return null;
    }
    if (initialDate > today) {
      setError("Initial date cannot be in the future");
      return null;
    }

    return { date: initialDate, value: val, units: qty };
  };

  const goNext = () => {
    setError("");
    if (step === 1) {
      if (!typeChosen) {
        setError("Select an asset type to continue");
        return;
      }
    } else if (step === 2) {
      if (!name.trim()) {
        setError("Name is required");
        return;
      }
    } else if (step === 3) {
      if (
        assetType === REAL_ESTATE_TYPE &&
        (price.trim() === "" || parseFloat(price) <= 0)
      ) {
        setError("Purchase price is required");
        return;
      }
      if (wantsInitialEntry() && !validateInitialEntry()) {
        return;
      }
    }
    setStep((current) => Math.min(WIZARD_STEPS.length, current + 1));
  };

  const goBack = () => {
    setError("");
    setStep((current) => Math.max(1, current - 1));
  };

  const openingHoldingLabel = (() => {
    if (!wantsInitialEntry()) return "None";
    if (isGold) {
      return goldBreakdown
        ? `${formatCurrency(
            goldBreakdown.assetValue,
          )} · ${initialUnits} g${
            goldBreakdown.diamondCarats > 0
              ? ` · ${goldBreakdown.diamondCarats} ct diamond`
              : ""
          }`
        : "Entered on the Holding step";
    }
    const value = parseFloat(initialValue);
    return !isNaN(value) && value > 0
      ? formatCurrency(value)
      : "Entered on the Holding step";
  })();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!isEditing && step < WIZARD_STEPS.length) {
      goNext();
      return;
    }
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    if (!owner && owners.length === 0) {
      setError("Owner is required");
      return;
    }

    const payload: AssetCreate = {
      owner: owner || owners[0],
      name: name.trim(),
      asset_type: assetType,
      symbol: SEARCHABLE_TYPES.includes(assetType) ? symbol.trim() || undefined : undefined,
      notes: notes.trim() || undefined,
    };

    if (isGold) {
      payload.details = { purity };
    }

    if (assetType === REAL_ESTATE_TYPE) {
      const p = parseFloat(price);
      const d = parseFloat(documentation);
      const b = parseFloat(broker);
      if (isNaN(p) || p <= 0) {
        setError("Price is required and must be greater than zero");
        return;
      }
      payload.details = {
        price: p,
        documentation: isNaN(d) ? 0 : d,
        broker: isNaN(b) ? 0 : b,
      };
    }

    if (!isEditing) {
      const entry = validateInitialEntry();
      if (!entry && wantsInitialEntry()) {
        return;
      }
      if (entry) {
        payload.initial_date = entry.date;
        payload.initial_value = entry.value;
        payload.initial_units = entry.units;
        payload.initial_cash_value = entry.cash_value;
        payload.initial_entry_details = entry.details;
      }
    }

    setError("");
    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {!isEditing && (
        <div className="flex items-center gap-1.5">
          {WIZARD_STEPS.map((label, index) => {
            const number = index + 1;
            const active = step === number;
            const done = step > number;
            return (
              <div
                key={label}
                className={cn(
                  "flex items-center gap-1.5",
                  index < WIZARD_STEPS.length - 1 && "flex-1",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                    done
                      ? "bg-emerald-600 text-white"
                      : active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : number}
                </span>
                <span
                  className={cn(
                    "text-[11px] font-medium",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
                {index < WIZARD_STEPS.length - 1 && (
                  <span className="h-px flex-1 bg-border" />
                )}
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!isEditing && step === 1 && (
        <section className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold">What are you adding?</h3>
            <p className="text-xs text-muted-foreground">
              Pick a type first. You can search for a stock or fund in the next
              step.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {SELECTABLE_ASSET_TYPES.map((type) => {
              const selected = typeChosen && assetType === type.value;
              return (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => handleAssetTypeChange(type.value)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-colors",
                    selected
                      ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                      : "border-border/70 bg-card hover:border-primary/30 hover:bg-muted/40",
                  )}
                >
                  <span className="block text-sm font-semibold">
                    {type.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {formatCategory(type.category)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {(isEditing || step === 2) && (
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <span className="h-1 w-1 rounded-full bg-primary" />
          Basics
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Reliance Industries"
            autoFocus
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="asset_owner">Owner</Label>
            <Select
              id="asset_owner"
              value={owner}
              onChange={(event) => setOwner(event.target.value)}
            >
              {owners.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </div>

          {isEditing && (
            <div className="space-y-2">
              <Label htmlFor="asset_type">Asset Type</Label>
              <AssetTypeSelect value={assetType} onChange={handleAssetTypeChange} />
            </div>
          )}

          {isGold && (
            <div className="space-y-2">
              <Label htmlFor="gold_purity">Gold Purity</Label>
              <Select
                id="gold_purity"
                value={purity}
                onChange={(e) => handlePurityChange(e.target.value as GoldPurity)}
              >
                {GOLD_PURITIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label} ({item.purityMark})
                  </option>
                ))}
              </Select>
            </div>
          )}

          {SEARCHABLE_TYPES.includes(assetType) && (
            <div className="relative space-y-2">
              <Label htmlFor="symbol">
                {assetType === "stock" ? "Symbol" : "Scheme Code"}
              </Label>
              <Input
                id="symbol"
                value={symbol}
                onChange={(e) => handleSymbolChange(e.target.value)}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                placeholder={
                  assetType === "stock"
                    ? "Type stock name or symbol"
                    : "Type scheme name or code"
                }
                autoComplete="off"
              />
              {showSuggestions && searchType && symbol.length >= 2 && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-60 overflow-auto rounded-lg border border-border/70 bg-card p-1 shadow-xl">
                  {searchLoading && (
                    <div className="px-3 py-2 text-sm text-muted-foreground">
                      Searching…
                    </div>
                  )}
                  {!searchLoading && suggestions.length === 0 && (
                    <div className="px-3 py-2 text-sm text-muted-foreground">
                      No results found
                    </div>
                  )}
                  {suggestions.map((item) => (
                    <button
                      key={item.symbol}
                      type="button"
                      className="w-full rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectSuggestion(item.symbol, item.name)}
                    >
                      <div className="font-medium">{item.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {item.symbol}
                        {item.exchange && ` · ${item.exchange}`}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
      )}

      {!isEditing && step === 3 && (
        <section className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              {isGold ? (
                <Gem className="h-4 w-4" />
              ) : assetType === REAL_ESTATE_TYPE ? (
                <Layers3 className="h-4 w-4" />
              ) : (
                <IndianRupee className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-sm font-semibold">
                {isGold
                  ? "Gold purchase"
                  : assetType === REAL_ESTATE_TYPE
                    ? "Property cost"
                    : "Initial holding"}
              </p>
              <p className="text-xs text-muted-foreground">
                {isGold
                  ? "Enter the invoice rate, weight, wastage and GST. Gold and diamond values count in your portfolio; the total is paid from cash."
                  : assetType === REAL_ESTATE_TYPE
                    ? "Add the purchase cost so valuation starts correctly. This amount is paid from cash."
                    : "Optional — the amount is paid from your cash balance. Add cash first if needed."}
              </p>
            </div>
          </div>

          {isGold ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="gold_store_name">Store name</Label>
                <Input
                  id="gold_store_name"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="e.g. Elite Jewellers"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="gold_grams">Gold weight (grams)</Label>
                  <Input
                    id="gold_grams"
                    type="number"
                    step="0.001"
                    value={initialUnits}
                    onChange={(e) => setInitialUnits(e.target.value)}
                    placeholder="e.g. 7.156"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gold_price">Gold rate (₹/gram)</Label>
                  <Input
                    id="gold_price"
                    type="number"
                    step="0.01"
                    value={goldPricePerGram}
                    onChange={(e) => {
                      setGoldPricePerGram(e.target.value);
                      setGoldPriceTouched(true);
                    }}
                    placeholder={
                      currentGoldRate
                        ? String(currentGoldRate.price_per_gram)
                        : "Optional"
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gold_value">Gold value (₹)</Label>
                  <Input
                    id="gold_value"
                    type="number"
                    step="0.01"
                    value={goldValue}
                    onChange={(e) => setGoldValue(e.target.value)}
                    placeholder="Optional override"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gold_wastage_mode">Wastage type</Label>
                  <Select
                    id="gold_wastage_mode"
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
                  <Label htmlFor="gold_wastage_value">
                    Wastage{" "}
                    {wastageMode === "percent"
                      ? "(%)"
                      : wastageMode === "grams"
                        ? "(grams)"
                        : "(₹)"}
                  </Label>
                  <Input
                    id="gold_wastage_value"
                    type="number"
                    step="0.0001"
                    value={wastageValue}
                    onChange={(e) => setWastageValue(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gold_making_mode">Making charge type</Label>
                  <Select
                    id="gold_making_mode"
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
                  <Label htmlFor="gold_making_value">
                    Making charge{" "}
                    {makingMode === "per_gram" ? "(₹/g)" : "(₹)"}
                  </Label>
                  <Input
                    id="gold_making_value"
                    type="number"
                    step="0.01"
                    value={makingValue}
                    onChange={(e) => setMakingValue(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gold_discount">Discount (₹)</Label>
                  <Input
                    id="gold_discount"
                    type="number"
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gold_gst_mode">GST type</Label>
                  <Select
                    id="gold_gst_mode"
                    value={gstMode}
                    onChange={(e) => setGstMode(e.target.value as GstMode)}
                  >
                    <option value="percent">Percentage</option>
                    <option value="amount">Amount (₹)</option>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gold_gst_value">
                    GST {gstMode === "percent" ? "(%)" : "(₹)"}
                  </Label>
                  <Input
                    id="gold_gst_value"
                    type="number"
                    step="0.01"
                    value={gstValue}
                    onChange={(e) => setGstValue(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gold_total_paid">
                    Total paid on bill (₹)
                  </Label>
                  <Input
                    id="gold_total_paid"
                    type="number"
                    step="0.01"
                    value={totalPaidOverride}
                    onChange={(e) => setTotalPaidOverride(e.target.value)}
                    placeholder="Optional override"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="initial_date">Purchase Date</Label>
                  <Input
                    id="initial_date"
                    type="date"
                    value={initialDate}
                    onChange={(e) => setInitialDate(e.target.value)}
                  />
                </div>
              </div>

              {!isCashMovementDate(initialDate) && (
                <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3.5 py-2.5 text-xs text-muted-foreground">
                  This is a backdated gold purchase. It will be added to your
                  portfolio history without deducting from Cash.
                </p>
              )}

              {isDiamondJewellery && (
                <>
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
                        Add one line per diamond or stone size. Diamond value
                        counts in the asset; setting charge is paid from cash.
                      </span>
                    </span>
                  </label>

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
                            updateDiamond(
                              index,
                              "ratePerCarat",
                              event.target.value,
                            )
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
                      <Label htmlFor="setting_charge">
                        Diamond setting charge (₹)
                      </Label>
                      <Input
                        id="setting_charge"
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
                </>
              )}

              <div className="rounded-lg border border-border/70 bg-background/70 px-3.5 py-3 text-sm">
                {!purchaseIsToday ? (
                  <p className="mb-3 border-b border-border/60 pb-3 text-xs text-muted-foreground">
                    Enter the gold rate printed on the invoice for this past
                    purchase.
                  </p>
                ) : currentGoldRate ? (
                  <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/60 pb-3 text-xs text-muted-foreground">
                    <span>
                      Current {goldPurityLabel(purity)} rate:{" "}
                      <span className="font-semibold text-foreground">
                        {formatCurrency(currentGoldRate.price_per_gram)}/g
                      </span>{" "}
                      · {currentGoldRate.source} ·{" "}
                      {formatRelativeTime(currentGoldRate.fetched_at)}
                      {currentGoldRate.stale && " (stale)"}
                    </span>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                      onClick={() => {
                        setGoldPricePerGram(
                          String(currentGoldRate.price_per_gram),
                        );
                        setGoldPriceTouched(false);
                      }}
                    >
                      <RefreshCw className="h-3 w-3" />
                      Use current
                    </button>
                  </div>
                ) : goldRates.isLoading ? (
                  <p className="mb-3 border-b border-border/60 pb-3 text-xs text-muted-foreground">
                    Fetching the current {goldPurityLabel(purity)} rate…
                  </p>
                ) : goldRates.error ? (
                  <p className="mb-3 border-b border-border/60 pb-3 text-xs text-muted-foreground">
                    Live rate unavailable. Enter the gold price manually.
                  </p>
                ) : null}

                {goldBreakdown ? (
                  <dl className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-muted-foreground">
                        Gold value
                        {goldBreakdown.pricePerGram
                          ? ` (${goldGrams} g × ${formatCurrency(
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
                    Enter the weight and gold price to see the invoice
                    breakdown.
                  </p>
                )}
              </div>
            </>
          ) : assetType === REAL_ESTATE_TYPE ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="price">Price (INR)</Label>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 2632000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="documentation">Documentation / Registration</Label>
                <Input
                  id="documentation"
                  type="number"
                  step="0.01"
                  value={documentation}
                  onChange={(e) => setDocumentation(e.target.value)}
                  placeholder="e.g. 34500"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="broker">Broker / Other Charges</Label>
                <Input
                  id="broker"
                  type="number"
                  step="0.01"
                  value={broker}
                  onChange={(e) => setBroker(e.target.value)}
                  placeholder="e.g. 50000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="initial_value">Total Value (INR)</Label>
                <Input
                  id="initial_value"
                  type="number"
                  step="0.01"
                  value={initialValue}
                  onChange={(e) => setInitialValue(e.target.value)}
                  placeholder="Total value"
                  readOnly
                  className="bg-muted/60"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="initial_date">Purchase Date</Label>
                <Input
                  id="initial_date"
                  type="date"
                  value={initialDate}
                  onChange={(e) => setInitialDate(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="initial_value">Value (INR)</Label>
                <Input
                  id="initial_value"
                  type="number"
                  step="0.01"
                  value={initialValue}
                  onChange={(e) => setInitialValue(e.target.value)}
                  placeholder="Total value"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="initial_units">Units / Quantity</Label>
                <Input
                  id="initial_units"
                  type="number"
                  step="0.001"
                  value={initialUnits}
                  onChange={(e) => setInitialUnits(e.target.value)}
                  placeholder="Quantity held"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="initial_date" className="flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                  Date
                </Label>
                <Input
                  id="initial_date"
                  type="date"
                  value={initialDate}
                  onChange={(e) => setInitialDate(e.target.value)}
                />
              </div>
            </div>
          )}
        </section>
      )}

      {(isEditing || step === 4) && (
        <>
          {!isEditing && (
            <section className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4">
              <p className="text-sm font-semibold">Review</p>
              <dl className="space-y-2 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted-foreground">Owner</dt>
                  <dd className="text-right font-medium">{owner || "—"}</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted-foreground">Type</dt>
                  <dd className="text-right font-medium">
                    {getAssetTypeLabel(assetType)}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted-foreground">Name</dt>
                  <dd className="text-right font-medium">
                    {name.trim() || "—"}
                  </dd>
                </div>
                {symbol.trim() && (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-muted-foreground">
                      {assetType === "stock" ? "Symbol" : "Scheme"}
                    </dt>
                    <dd className="text-right font-medium">{symbol}</dd>
                  </div>
                )}
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted-foreground">Opening holding</dt>
                  <dd className="text-right font-medium">
                    {openingHoldingLabel}
                  </dd>
                </div>
              </dl>
            </section>
          )}

          <section className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Input
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
            />
          </section>
        </>
      )}

      {isEditing ? (
        <div className="flex flex-col-reverse gap-2 border-t border-border/60 pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save changes"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col-reverse gap-2 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={step === 1 ? onCancel : goBack}
          >
            {step === 1 ? "Cancel" : "Back"}
          </Button>
          {step < WIZARD_STEPS.length ? (
            <Button type="button" onClick={goNext}>
              Next
            </Button>
          ) : (
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : "Create asset"}
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
