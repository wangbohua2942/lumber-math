import { describe, expect, it } from "vitest";
import {
  boardFeet,
  boardFeetToLinearFeet,
  calcTotals,
  doyle,
  internationalQuarter,
  linearFeetToBoardFeet,
  parseNumber,
  scribner,
  scribnerDecimalC,
  type RowInput,
} from "./lumber-math";

const row = (over: Partial<RowInput>): RowInput => ({
  t: "1",
  w: "8",
  l: "8",
  qty: "1",
  price: "",
  ...over,
});

describe("parseNumber", () => {
  it("parses decimals, fractions, mixed numbers and inch marks", () => {
    expect(parseNumber("8")).toBe(8);
    expect(parseNumber("1.25")).toBe(1.25);
    expect(parseNumber("5/4")).toBe(1.25);
    expect(parseNumber("4/4")).toBe(1);
    expect(parseNumber("7-1/4")).toBe(7.25);
    expect(parseNumber("3 1/2")).toBe(3.5);
    expect(parseNumber('8"')).toBe(8);
    expect(parseNumber("1,200")).toBe(1200);
  });
  it("returns NaN for invalid input", () => {
    for (const bad of ["", " ", "abc", "1/0", "-3", "1..2", "5/"]) {
      expect(parseNumber(bad)).toBeNaN();
    }
  });
});

describe("board foot math", () => {
  it("1 x 8 x 8 ft = 5.33 BF", () => {
    expect(boardFeet(1, 8, 8)).toBeCloseTo(5.3333, 4);
  });
  it("nominal 2x4x8 = 5.33 BF but actual 1.5x3.5x8 = 3.5 BF", () => {
    const r = row({ t: "2", w: "4", l: "8", nominal: "2x4" });
    expect(calcTotals([r], "imperial", "nominal", "0").boardFeet).toBeCloseTo(5.3333, 4);
    expect(calcTotals([r], "imperial", "actual", "0").boardFeet).toBeCloseTo(3.5, 4);
  });
  it("non-nominal rows ignore actual mode", () => {
    const r = row({ t: "5/4", w: "6", l: "10" });
    expect(calcTotals([r], "imperial", "actual", "0").boardFeet).toBeCloseTo(6.25, 4);
  });
  it("metric input matches imperial", () => {
    const r = row({ t: "25.4", w: "203.2", l: "2.4384" });
    expect(calcTotals([r], "metric", "nominal", "0").boardFeet).toBeCloseTo(5.3333, 3);
  });
  it("applies qty, waste and price", () => {
    const r = row({ t: "4/4", w: "8", l: "8", qty: "4", price: "9.5" });
    const t = calcTotals([r], "imperial", "nominal", "10");
    expect(t.boardFeet).toBeCloseTo(21.3333, 3);
    expect(t.boardFeetWithWaste).toBeCloseTo(23.4667, 3);
    expect(t.cost).toBeCloseTo(21.3333 * 1.1 * 9.5, 2);
    expect(t.pieces).toBe(4);
    expect(t.cubicMeters).toBeCloseTo(21.3333 * 0.00235974, 5);
  });
  it("invalid rows count as zero and are flagged", () => {
    const t = calcTotals([row({ t: "x" }), row({ qty: "0" }), row({})], "imperial", "nominal", "0");
    expect(t.rows.map((r) => r.valid)).toEqual([false, false, true]);
    expect(t.boardFeet).toBeCloseTo(5.3333, 4);
  });
  it("clamps waste to 0-100 and ignores junk", () => {
    const r = row({});
    expect(calcTotals([r], "imperial", "nominal", "abc").boardFeetWithWaste).toBeCloseTo(5.3333, 4);
    expect(calcTotals([r], "imperial", "nominal", "500").boardFeetWithWaste).toBeCloseTo(10.6667, 4);
  });
  it("linear feet <-> board feet round trip", () => {
    const bf = linearFeetToBoardFeet(100, 1, 6);
    expect(bf).toBe(50);
    expect(boardFeetToLinearFeet(bf, 1, 6)).toBe(100);
  });
});

describe("log rules (16 ft logs, published reference values)", () => {
  it("Doyle", () => {
    expect(doyle(10, 16)).toBe(36);
    expect(doyle(12, 16)).toBe(64);
    expect(doyle(20, 16)).toBe(256);
    expect(doyle(4, 16)).toBe(0);
  });
  it("Scribner approximation and Decimal C", () => {
    expect(scribner(10, 16)).toBeCloseTo(55, 0);
    expect(scribner(12, 16)).toBeCloseTo(86, 0);
    expect(scribner(20, 16)).toBeCloseTo(272, 0);
    expect(scribnerDecimalC(10, 16)).toBe(6);
    expect(scribnerDecimalC(12, 16)).toBe(9);
  });
  it("International 1/4 inch", () => {
    const expected: Array<[number, number]> = [
      [10, 65],
      [12, 97],
      [14, 136],
      [16, 181],
      [20, 290],
    ];
    for (const [d, bf] of expected) {
      expect(Math.abs(internationalQuarter(d, 16) - bf)).toBeLessThanOrEqual(1);
    }
  });
  it("handles empty or invalid input", () => {
    expect(internationalQuarter(0, 16)).toBe(0);
    expect(scribner(-1, 16)).toBe(0);
    expect(doyle(10, 0)).toBe(0);
  });
});
