/**
 * 纯前端算量核心：板英尺（board foot）与原木尺规（log rules）。
 * 所有函数无副作用，由 vitest 覆盖；页面组件只负责输入输出。
 */

export type UnitSystem = "imperial" | "metric";
/** nominal = 行业按名义尺寸计价（2×4 按 2×4 算）；actual = 按实际刨光尺寸算 */
export type SizingMode = "nominal" | "actual";

export const MM_PER_INCH = 25.4;
export const M_PER_FOOT = 0.3048;
/** 1 BF = 144 in³ = 0.00235974 m³ */
export const M3_PER_BF = 0.00235974;
export const FT3_PER_BF = 1 / 12;

/** 规格材：名义尺寸 → 实际尺寸（英寸，美国 PS 20 常见刨光规格） */
export const DIMENSIONAL_LUMBER: Record<
  string,
  { nominal: [number, number]; actual: [number, number] }
> = {
  "1x4": { nominal: [1, 4], actual: [0.75, 3.5] },
  "1x6": { nominal: [1, 6], actual: [0.75, 5.5] },
  "1x8": { nominal: [1, 8], actual: [0.75, 7.25] },
  "1x10": { nominal: [1, 10], actual: [0.75, 9.25] },
  "1x12": { nominal: [1, 12], actual: [0.75, 11.25] },
  "2x2": { nominal: [2, 2], actual: [1.5, 1.5] },
  "2x4": { nominal: [2, 4], actual: [1.5, 3.5] },
  "2x6": { nominal: [2, 6], actual: [1.5, 5.5] },
  "2x8": { nominal: [2, 8], actual: [1.5, 7.25] },
  "2x10": { nominal: [2, 10], actual: [1.5, 9.25] },
  "2x12": { nominal: [2, 12], actual: [1.5, 11.25] },
  "4x4": { nominal: [4, 4], actual: [3.5, 3.5] },
  "4x6": { nominal: [4, 6], actual: [3.5, 5.5] },
  "6x6": { nominal: [6, 6], actual: [5.5, 5.5] },
};

/** 硬木四分制厚度（x/4 英寸） */
export const QUARTER_THICKNESS = [
  { label: "4/4", inches: 1 },
  { label: "5/4", inches: 1.25 },
  { label: "6/4", inches: 1.5 },
  { label: "8/4", inches: 2 },
  { label: "10/4", inches: 2.5 },
  { label: "12/4", inches: 3 },
  { label: "16/4", inches: 4 },
] as const;

/**
 * 解析数字文本，支持小数、分数（"1/2"）、带分数（"7 1/4"、"7-1/4"）与英寸符号。
 * 无法解析返回 NaN。"4/4" 自然得到 1，"5/4" 得到 1.25。
 */
export function parseNumber(input: string): number {
  const s = input.trim().replace(/,/g, "").replace(/["″”]$/, "").trim();
  if (!s) return NaN;
  const frac = /^(?:(\d+(?:\.\d+)?)[\s-]+)?(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (frac) {
    const den = parseInt(frac[3], 10);
    if (den === 0) return NaN;
    const whole = frac[1] ? parseFloat(frac[1]) : 0;
    return whole + parseInt(frac[2], 10) / den;
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  return parseFloat(s);
}

export interface RowInput {
  t: string; // 厚度：英寸或毫米
  w: string; // 宽度：英寸或毫米
  l: string; // 长度：英尺或米
  qty: string;
  price: string; // 每 BF 单价（美元），可空
  /** 由「标准规格」添加的行带名义规格键，如 "2x4" */
  nominal?: string;
}

export interface RowResult {
  valid: boolean;
  boardFeet: number; // 含数量，不含损耗
  cost: number; // 含损耗
}

export interface Totals {
  rows: RowResult[];
  boardFeet: number;
  boardFeetWithWaste: number;
  cubicMeters: number;
  cubicFeet: number;
  cost: number;
  pieces: number;
}

/** 返回该行用于计算的 [厚(in), 宽(in), 长(ft)] */
export function rowDimensions(
  row: RowInput,
  unit: UnitSystem,
  mode: SizingMode,
): { t: number; w: number; lFt: number } {
  const lRaw = parseNumber(row.l);
  const lFt = unit === "metric" ? lRaw / M_PER_FOOT : lRaw;
  if (mode === "actual" && row.nominal && DIMENSIONAL_LUMBER[row.nominal]) {
    const [t, w] = DIMENSIONAL_LUMBER[row.nominal].actual;
    return { t, w, lFt };
  }
  const tRaw = parseNumber(row.t);
  const wRaw = parseNumber(row.w);
  return {
    t: unit === "metric" ? tRaw / MM_PER_INCH : tRaw,
    w: unit === "metric" ? wRaw / MM_PER_INCH : wRaw,
    lFt,
  };
}

/** 板英尺 = 厚(in) × 宽(in) × 长(ft) ÷ 12 */
export function boardFeet(tIn: number, wIn: number, lFt: number): number {
  return (tIn * wIn * lFt) / 12;
}

export function calcTotals(
  rows: RowInput[],
  unit: UnitSystem,
  mode: SizingMode,
  wastePctText: string,
): Totals {
  const wasteParsed = parseNumber(wastePctText);
  const waste = Number.isFinite(wasteParsed) ? Math.min(Math.max(wasteParsed, 0), 100) : 0;
  let bf = 0;
  let cost = 0;
  let pieces = 0;
  const results = rows.map((row): RowResult => {
    const { t, w, lFt } = rowDimensions(row, unit, mode);
    const qty = parseNumber(row.qty);
    const ok = [t, w, lFt, qty].every((v) => Number.isFinite(v) && v > 0);
    if (!ok) return { valid: false, boardFeet: 0, cost: 0 };
    const rowBf = boardFeet(t, w, lFt) * qty;
    const price = parseNumber(row.price);
    const rowCost = rowBf * (1 + waste / 100) * (Number.isFinite(price) && price > 0 ? price : 0);
    bf += rowBf;
    cost += rowCost;
    pieces += qty;
    return { valid: true, boardFeet: rowBf, cost: rowCost };
  });
  return {
    rows: results,
    boardFeet: bf,
    boardFeetWithWaste: bf * (1 + waste / 100),
    cubicMeters: bf * M3_PER_BF,
    cubicFeet: bf * FT3_PER_BF,
    cost,
    pieces,
  };
}

/** 线性英尺 → 板英尺：LF × 厚(in) × 宽(in) ÷ 12 */
export function linearFeetToBoardFeet(linearFt: number, tIn: number, wIn: number): number {
  return (linearFt * tIn * wIn) / 12;
}

/** 板英尺 → 线性英尺 */
export function boardFeetToLinearFeet(bf: number, tIn: number, wIn: number): number {
  return (bf * 12) / (tIn * wIn);
}

// ---------- 原木尺规 ----------

/** Doyle：BF = ((D − 4) ÷ 4)² × L，D 为小头去皮直径（英寸），L 为长度（英尺） */
export function doyle(dIn: number, lFt: number): number {
  if (!(dIn > 4) || !(lFt > 0)) return 0;
  return ((dIn - 4) / 4) ** 2 * lFt;
}

/**
 * Scribner（公式近似）：(0.79D² − 2D − 4) × L ÷ 16。
 * Scribner 本质是图表规则，公式与官方表可能相差约 ±10 BF，仅作估算。
 */
export function scribner(dIn: number, lFt: number): number {
  if (!(dIn > 0) || !(lFt > 0)) return 0;
  return Math.max(0.79 * dIn * dIn - 2 * dIn - 4, 0) * (lFt / 16);
}

/** Scribner Decimal C：按 10 BF 取整后除以 10（64 BF → 6） */
export function scribnerDecimalC(dIn: number, lFt: number): number {
  return Math.round(scribner(dIn, lFt) / 10);
}

/**
 * International 1/4"：每 4 英尺一段 0.905 × (0.22d² − 0.71d)，
 * 小头向大头每 4 英尺直径增加 1/2 英寸（taper），不足 4 英尺的尾段按比例计。
 */
export function internationalQuarter(dIn: number, lFt: number): number {
  if (!(dIn > 0) || !(lFt > 0)) return 0;
  let total = 0;
  let remaining = lFt;
  let d = dIn;
  while (remaining > 0) {
    const seg = Math.min(4, remaining);
    total += Math.max(0.22 * d * d - 0.71 * d, 0) * (seg / 4);
    remaining -= seg;
    d += 0.5;
  }
  return total * 0.905;
}

export type LogRule = "doyle" | "scribner" | "international";

export function logBoardFeet(rule: LogRule, dIn: number, lFt: number): number {
  if (rule === "doyle") return doyle(dIn, lFt);
  if (rule === "scribner") return scribner(dIn, lFt);
  return internationalQuarter(dIn, lFt);
}

// ---------- 格式化 ----------

export function formatNumber(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatMoney(n: number): string {
  if (!Number.isFinite(n)) return "$0.00";
  return `$${formatNumber(n, 2)}`;
}
