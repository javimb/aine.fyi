import { describe, expect, it } from "vitest";
import { deriveCnFromGs1, isGs1, parseGs1 } from "./parse-gs1";

const GS = "\u001d";
const PAYLOAD = `${GS}01084700067272321727123110LOT123${GS}21SN999`;
const PAYLOAD_712 = `${GS}010847000672723221SN999${GS}7126727232`;
const PAYLOAD_NO_GS = `01084700067272321727123110LOT123${GS}21SN999`;
const PAYLOAD_REORDERED = `${GS}7126727232${GS}010847000672723221SN999`;

describe("parseGs1", () => {
  it("parses template, lot, and serial payloads terminated by GS", () => {
    expect(parseGs1(PAYLOAD)).toEqual({
      "01": "08470006727232",
      "17": "271231",
      "10": "LOT123",
      "21": "SN999",
    });
  });

  it("parses AIs in any order and without a leading GS", () => {
    expect(parseGs1(PAYLOAD_REORDERED)).toEqual({
      "01": "08470006727232",
      "21": "SN999",
      "712": "6727232",
    });
    expect(parseGs1(PAYLOAD_NO_GS)).toEqual({
      "01": "08470006727232",
      "17": "271231",
      "10": "LOT123",
      "21": "SN999",
    });
  });

  it("returns null for truncated, malformed, or unknown-AI payloads", () => {
    expect(parseGs1(`${GS}01084`)).toBeNull();
    expect(parseGs1("HOLA MUNDO")).toBeNull();
    expect(parseGs1(`${GS}9908470006727232`)).toBeNull();
  });
});

describe("isGs1", () => {
  it("distinguishes GS1 payloads from plain text", () => {
    expect(isGs1(`${GS}0108470006727232`)).toBe(true);
    expect(isGs1("HOLA MUNDO")).toBe(false);
  });
});

describe("deriveCnFromGs1", () => {
  it("derives canonical EAN-13 and CN from AI 01 payload", () => {
    expect(deriveCnFromGs1(PAYLOAD)).toEqual({
      cn: "672723",
      ean13: "8470006727232",
    });
  });

  it("prefers and validates AI 712", () => {
    expect(deriveCnFromGs1(PAYLOAD_712)).toEqual({
      cn: "672723",
      ean13: "8470006727232",
    });
  });

  it("uses AI 712 when AI 01 indicator is non-zero", () => {
    expect(
      deriveCnFromGs1(`${GS}011847000672723921SN999${GS}7126727232`),
    ).toEqual({ cn: "672723", ean13: "8470006727232" });
  });

  it("rejects invalid AI 712 checksum", () => {
    expect(deriveCnFromGs1(`${GS}7126727233`)).toBeNull();
  });

  it("rejects non-zero indicator GTIN without AI 712", () => {
    expect(deriveCnFromGs1(`${GS}01184700067272391727123110LOT1`)).toBeNull();
  });

  it("rejects foreign GTIN prefix", () => {
    expect(deriveCnFromGs1(`${GS}0105901234123457`)).toBeNull();
  });

  it("rejects malformed GS1 payloads without throwing", () => {
    expect(deriveCnFromGs1(`${GS}01084`)).toBeNull();
    expect(deriveCnFromGs1("HOLA MUNDO")).toBeNull();
  });
});
