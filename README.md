# lumber-math

Zero-dependency TypeScript functions for lumber board-foot calculations, PS 20 nominal vs. actual dimensional sizing, linear-to-board-foot conversion, and North American log scaling rules (**Doyle**, **Scribner Decimal C**, and **International 1/4-inch**).

Powering the free browser calculators at **[WoodLayoutCalc](https://woodlayoutcalc.com/)**:
- [Board Foot Calculator](https://woodlayoutcalc.com/) — Multi-row lumber list estimator with waste factor, price per BF/MBF, CSV export, and shareable cut-list URLs
- [Log Board Foot Calculator](https://woodlayoutcalc.com/log-board-foot-calculator/) — Side-by-side Doyle, Scribner Decimal C, and International 1/4" log rules with 8"–40" charts
- [Linear Feet to Board Feet Converter](https://woodlayoutcalc.com/linear-feet-to-board-feet/)
- [How to Calculate Board Feet](https://woodlayoutcalc.com/how-to-calculate-board-feet/)

## Features

- **Fractional & quarter-thickness parsing (`parseNumber`)**: Parses decimals (`1.25`), simple fractions (`5/4`, `4/4`), mixed numbers (`7 1/4`, `7-1/4`), and trailing inch marks (`8"`).
- **PS 20 nominal vs. actual sizing (`DIMENSIONAL_LUMBER`)**: Supports `1x4`–`1x12`, `2x2`–`2x12`, `4x4`, `4x6`, and `6x6` nominal and surfaced dimensions.
- **Multi-row list totals (`calcTotals`)**: Computes board feet, waste-adjusted board feet, cubic feet, cubic meters, piece count, and cost across mixed imperial or metric rows.
- **Log scaling rules (`doyle`, `scribner`, `scribnerDecimalC`, `internationalQuarter`)**: Implements Doyle, Scribner polynomial approximation + Decimal C index, and segmented International 1/4" with 0.5" taper per 4-foot section.

## Quick Example

```ts
import { boardFeet, calcTotals, doyle, internationalQuarter, parseNumber } from "./src/lumber-math";

parseNumber("7 1/4"); // 7.25
boardFeet(1, 8, 8);   // 5.3333...

const totals = calcTotals(
  [{ t: "4/4", w: "8", l: "8", qty: "4", price: "9.5" }],
  "imperial",
  "nominal",
  "10"
);

doyle(12, 16);                // 64
internationalQuarter(12, 16); // ~97
```

## Development

```bash
npm install
npm test
npm run typecheck
```

## License

MIT
