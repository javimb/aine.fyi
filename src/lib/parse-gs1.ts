import { extractCnFromEan13 } from "./query-detection";
import { validateBarcodeEAN13 } from "./validate-barcode";

const GS = "\u001d";
const FIXED_LENGTHS: Record<string, number> = {
  "01": 14,
  "17": 6,
  "712": 7,
};
const VARIABLE_AIS = new Set(["10", "21"]);

export function parseGs1(text: string): Record<string, string> | null {
  let i = 0;
  while (i < text.length && text[i] === GS) i++;

  const result: Record<string, string> = {};
  let parsedAny = false;

  while (i < text.length) {
    while (i < text.length && text[i] === GS) i++;
    if (i >= text.length) break;

    // AI 712 is three digits, so it must be matched before any 2-digit AI.
    let ai: string | null = null;
    if (text.slice(i, i + 3) === "712") {
      ai = "712";
      i += 3;
    } else {
      const candidate = text.slice(i, i + 2);
      if (
        FIXED_LENGTHS[candidate] !== undefined ||
        VARIABLE_AIS.has(candidate)
      ) {
        ai = candidate;
        i += 2;
      }
    }

    if (!ai) return null;

    if (VARIABLE_AIS.has(ai)) {
      const end = text.indexOf(GS, i);
      const value = end === -1 ? text.slice(i) : text.slice(i, end);
      if (value.length === 0) return null;
      result[ai] = value;
      i = end === -1 ? text.length : end;
    } else {
      const length = FIXED_LENGTHS[ai];
      const value = text.slice(i, i + length);
      if (value.length !== length || !/^\d+$/.test(value)) return null;
      result[ai] = value;
      i += length;
    }

    parsedAny = true;
  }

  return parsedAny ? result : null;
}

export function isGs1(text: string): boolean {
  return parseGs1(text) !== null;
}

export function deriveCnFromGs1(
  text: string,
): { cn: string; ean13: string } | null {
  const parsed = parseGs1(text);
  if (!parsed) return null;

  const nhrn = parsed["712"];
  if (nhrn !== undefined) {
    if (!/^\d{7}$/.test(nhrn)) return null;
    const ean13 = `847000${nhrn}`;
    if (!validateBarcodeEAN13(ean13)) return null;
    return { cn: nhrn.slice(0, 6), ean13 };
  }

  const ai01 = parsed["01"];
  if (!ai01 || !/^\d{14}$/.test(ai01) || !ai01.startsWith("0847000")) {
    return null;
  }

  const ean13 = ai01.slice(1);
  if (!validateBarcodeEAN13(ean13)) return null;

  const cn = extractCnFromEan13(ean13);
  return cn ? { cn, ean13 } : null;
}
