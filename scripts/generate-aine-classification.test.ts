import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  parseAtcDictionary,
  parsePrincipios,
  cimaPrincipioId,
  selectCimaNregistro,
  extractCimaAtcCodes,
  fetchCimaAtcCodes,
  buildFamilyMap,
  generateTsFile,
} from "./generate-aine-classification";

function createTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "aine-test-"));
}

describe("parseAtcDictionary", () => {
  it("parses <codigoatc> and <descatc> tags from AEMPS XML", () => {
    const tmpDir = createTempDir();
    const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<aemps_prescripcion_atc>
  <atc>
    <codigoatc>M01AB</codigoatc>
    <descatc>Derivados del acido acetico</descatc>
  </atc>
  <atc>
    <codigoatc>M01AE</codigoatc>
    <descatc>Derivados del acido propionico</descatc>
  </atc>
</aemps_prescripcion_atc>`;
    fs.writeFileSync(path.join(tmpDir, "DICCIONARIO_ATC.xml"), xmlContent);

    const result = parseAtcDictionary(tmpDir);
    expect(result.get("M01AB")).toBe("Derivados del acido acetico");
    expect(result.get("M01AE")).toBe("Derivados del acido propionico");

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("falls back to <cod_atc>, <des_atc>, <descripcion>, <nombre> tags", () => {
    const tmpDir = createTempDir();
    const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<aemps_prescripcion_atc>
  <atc>
    <cod_atc>M01AC</cod_atc>
    <des_atc>Oxicams</des_atc>
  </atc>
  <atc>
    <cod_atc>M01AG</cod_atc>
    <descripcion>Fenamatos</descripcion>
  </atc>
  <atc>
    <cod_atc>M01AH</cod_atc>
    <nombre>Coxibs</nombre>
  </atc>
</aemps_prescripcion_atc>`;
    fs.writeFileSync(path.join(tmpDir, "DICCIONARIO_ATC.xml"), xmlContent);

    const result = parseAtcDictionary(tmpDir);
    expect(result.get("M01AC")).toBe("Oxicams");
    expect(result.get("M01AG")).toBe("Fenamatos");
    expect(result.get("M01AH")).toBe("Coxibs");

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});

describe("buildFamilyMap", () => {
  it("includes 5-character M01A codes and excludes 4-character codes", () => {
    const atcDictionary = new Map<string, string>([
      ["M01A", "Antiinflamatorios no esteroideos"],
      ["M01AB", "Derivados del acido acetico"],
      ["M01AE", "Derivados del acido propionico"],
    ]);
    const result = buildFamilyMap(atcDictionary);
    expect(result["M01AB"]).toBe("Derivados del acido acetico");
    expect(result["M01AE"]).toBe("Derivados del acido propionico");
    expect(result["M01A"]).toBeUndefined();
  });

  it("strips ATC code prefix from descriptions", () => {
    const atcDictionary = new Map<string, string>([
      [
        "M01AB",
        "M01AB - Derivados del acido acetico y sustancias relacionadas",
      ],
      ["M01AE", "M01AE – Derivados del acido propionico"],
    ]);
    const result = buildFamilyMap(atcDictionary);
    expect(result["M01AB"]).toBe(
      "Derivados del acido acetico y sustancias relacionadas",
    );
    expect(result["M01AE"]).toBe("Derivados del acido propionico");
  });

  it("uses descriptions without a prefix pattern as-is", () => {
    const atcDictionary = new Map<string, string>([
      ["M01AA", "Butilpirazolidinas"],
    ]);
    const result = buildFamilyMap(atcDictionary);
    expect(result["M01AA"]).toBe("Butilpirazolidinas");
  });

  it("includes N02BA in the family map", () => {
    const atcDictionary = new Map<string, string>([["N02BA", "Salicilatos"]]);
    const result = buildFamilyMap(atcDictionary);
    expect(result["N02BA"]).toBe("Salicilatos");
  });
});

describe("parseAtcDictionary error handling", () => {
  const exitMock = vi.spyOn(process, "exit").mockImplementation((code) => {
    throw new Error(`process.exit(${code})`);
  });

  afterEach(() => {
    exitMock.mockClear();
  });

  it("exits with error when DICCIONARIO_ATC.xml is missing", () => {
    const tmpDir = createTempDir();
    try {
      expect(() => parseAtcDictionary(tmpDir)).toThrow("process.exit(1)");
      expect(exitMock).toHaveBeenCalledWith(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("exits with error when XML has unexpected root element", () => {
    const tmpDir = createTempDir();
    const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<unexpected_root>
  <atc><codigoatc>M01AB</codigoatc><descatc>Test</descatc></atc>
</unexpected_root>`;
    fs.writeFileSync(path.join(tmpDir, "DICCIONARIO_ATC.xml"), xmlContent);
    try {
      expect(() => parseAtcDictionary(tmpDir)).toThrow("process.exit(1)");
      expect(exitMock).toHaveBeenCalledWith(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("exits with error when XML has no <atc> entries", () => {
    const tmpDir = createTempDir();
    const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<aemps_prescripcion_atc>
</aemps_prescripcion_atc>`;
    fs.writeFileSync(path.join(tmpDir, "DICCIONARIO_ATC.xml"), xmlContent);
    try {
      expect(() => parseAtcDictionary(tmpDir)).toThrow("process.exit(1)");
      expect(exitMock).toHaveBeenCalledWith(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("generateTsFile", () => {
  it("produces valid TypeScript with classification entries and lastUpdated", () => {
    const classification = new Map<
      string,
      { level: "RED" | "AMBER" | "YELLOW" | "GREEN"; family: string }
    >([
      [
        "IBUPROFENO",
        { level: "RED", family: "Derivados del acido propionico" },
      ],
      ["PARACETAMOL", { level: "GREEN", family: "" }],
    ]);
    const result = generateTsFile(classification, "2025-01-01");
    expect(result).toContain(
      '"IBUPROFENO": { level: "RED", family: "Derivados del acido propionico" }',
    );
    expect(result).toContain('"PARACETAMOL": { level: "GREEN", family: "" }');
    expect(result).toContain('export const lastUpdated = "2025-01-01"');
    expect(result).toContain("Auto-generated");
  });

  it("sorts entries alphabetically", () => {
    const classification = new Map<
      string,
      { level: "RED" | "GREEN"; family: string }
    >([
      [
        "DICLOFENACO",
        {
          level: "RED",
          family: "Derivados del acido acetico y sustancias relacionadas",
        },
      ],
      ["ACECLOFENACO", { level: "GREEN", family: "" }],
    ]);
    const result = generateTsFile(classification, "2025-01-01");
    const acePos = result.indexOf("ACECLOFENACO");
    const dicPos = result.indexOf("DICLOFENACO");
    expect(acePos).toBeLessThan(dicPos);
  });
});

describe("parsePrincipios", () => {
  it("captures codigoprincipioactivo and normalizes principio names", () => {
    const tmpDir = createTempDir();
    try {
      const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<aemps_prescripcion_principios_activos>
  <principiosactivos>
    <nroprincipioactivo>6839</nroprincipioactivo>
    <codigoprincipioactivo>2108A</codigoprincipioactivo>
    <principioactivo>  Ketorolaco  </principioactivo>
  </principiosactivos>
  <principiosactivos>
    <nroprincipioactivo>6840</nroprincipioactivo>
    <principioactivo>Otro principio</principioactivo>
  </principiosactivos>
</aemps_prescripcion_principios_activos>`;
      fs.writeFileSync(
        path.join(tmpDir, "DICCIONARIO_PRINCIPIOS_ACTIVOS.xml"),
        xmlContent,
      );

      const result = parsePrincipios(tmpDir);

      expect(result.get(6839)).toEqual({
        name: "KETOROLACO",
        code: "2108A",
      });
      expect(result.get(6840)).toEqual({
        name: "OTRO PRINCIPIO",
        code: "",
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("cimaPrincipioId", () => {
  it("extracts the leading numeric id from codigo", () => {
    expect(cimaPrincipioId("2108A")).toBe(2108);
    expect(cimaPrincipioId("2108TR")).toBe(2108);
    expect(cimaPrincipioId(" 2108A ")).toBe(2108);
  });

  it("returns null when codigo has no positive leading number", () => {
    expect(cimaPrincipioId("")).toBeNull();
    expect(cimaPrincipioId("ABC")).toBeNull();
    expect(cimaPrincipioId("0")).toBeNull();
  });
});

describe("selectCimaNregistro", () => {
  it("picks the lowest numeric nregistro regardless of order", () => {
    expect(
      selectCimaNregistro([
        { nregistro: "61690" },
        { nregistro: "58976" },
        { nregistro: "70098" },
      ]),
    ).toBe("58976");
  });

  it("prefers numeric nregistro over non-numeric values", () => {
    expect(
      selectCimaNregistro([{ nregistro: "334 295-9" }, { nregistro: "100" }]),
    ).toBe("100");
  });

  it("returns non-numeric nregistro sorted lexicographically when no numeric value exists", () => {
    expect(
      selectCimaNregistro([{ nregistro: "334 295-9" }, { nregistro: "100A" }]),
    ).toBe("100A");
    expect(selectCimaNregistro([{ nregistro: "334 295-9" }])).toBe("334 295-9");
  });

  it("accepts numeric nregistro values", () => {
    expect(
      selectCimaNregistro([{ nregistro: 70098 }, { nregistro: 58976 }]),
    ).toBe("58976");
  });

  it("returns null for empty, non-array, or entries without nregistro", () => {
    expect(selectCimaNregistro([])).toBeNull();
    expect(selectCimaNregistro(null)).toBeNull();
    expect(selectCimaNregistro({ resultados: [] })).toBeNull();
    expect(selectCimaNregistro([{}, { nregistro: "  " }])).toBeNull();
  });
});

describe("extractCimaAtcCodes", () => {
  it("returns all ATC codes when an active principle id matches", () => {
    const detail = {
      principiosActivos: [{ id: 2108 }],
      atcs: [{ codigo: "M01A" }, { codigo: "M01AB" }, { codigo: "M01AB15" }],
    };

    expect(extractCimaAtcCodes(detail, 2108)).toEqual(
      new Set(["M01A", "M01AB", "M01AB15"]),
    );
  });

  it("rejects detail when no active principle id matches", () => {
    const detail = {
      principiosActivos: [{ id: 999 }, { id: 1000 }],
      atcs: [{ codigo: "M01AB" }],
    };

    expect(extractCimaAtcCodes(detail, 2108)).toEqual(new Set());
  });

  it("matches numeric string and bigint-like active principle ids", () => {
    const withStringId = {
      principiosActivos: [{ id: "2108" }],
      atcs: [{ codigo: "M01AB" }],
    };
    const withBigIntId = {
      principiosActivos: [{ id: BigInt(2108) }],
      atcs: [{ codigo: "M01AB" }],
    };

    expect(extractCimaAtcCodes(withStringId, 2108)).toEqual(new Set(["M01AB"]));
    expect(extractCimaAtcCodes(withBigIntId, 2108)).toEqual(new Set(["M01AB"]));
  });

  it("returns empty set for missing or empty atcs, non-object detail, or missing principiosActivos", () => {
    const base = { principiosActivos: [{ id: 2108 }] };

    expect(extractCimaAtcCodes({ ...base, atcs: [] }, 2108)).toEqual(new Set());
    expect(extractCimaAtcCodes(base, 2108)).toEqual(new Set());
    expect(extractCimaAtcCodes(null, 2108)).toEqual(new Set());
    expect(extractCimaAtcCodes("detail", 2108)).toEqual(new Set());
    expect(extractCimaAtcCodes({ atcs: [{ codigo: "M01AB" }] }, 2108)).toEqual(
      new Set(),
    );
  });

  it("ignores blank codigo values and dedupes codes", () => {
    const detail = {
      principiosActivos: [{ id: 2108 }],
      atcs: [
        { codigo: " M01AB " },
        { codigo: "M01AB" },
        { codigo: "" },
        { codigo: "   " },
        {},
      ],
    };

    expect(extractCimaAtcCodes(detail, 2108)).toEqual(new Set(["M01AB"]));
  });
});

type MockFetchResponse = {
  ok: boolean;
  status?: number;
  json: () => Promise<unknown>;
};

function mockResponse(body: unknown, ok = true): MockFetchResponse {
  return { ok, status: ok ? 200 : 500, json: async () => body };
}

function createMockFetch(
  handler: (
    url: string,
    init?: RequestInit,
  ) => MockFetchResponse | Promise<MockFetchResponse>,
) {
  return vi.fn(async (input: string, init?: RequestInit) =>
    handler(input, init),
  );
}

describe("fetchCimaAtcCodes", () => {
  const listUrl =
    "https://cima.aemps.es/cima/rest/medicamentos?idpractiv1=2108&npactiv=1";
  const expectedHeaders = {
    headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" },
  };

  it("fetches listing and detail and returns extracted ATC codes", async () => {
    const fetchImpl = createMockFetch((url) => {
      if (url === listUrl) {
        return mockResponse({
          totalFilas: 2,
          resultados: [{ nregistro: "61690" }, { nregistro: "58976" }],
        });
      }
      return mockResponse({
        principiosActivos: [{ id: 2108 }],
        atcs: [{ codigo: "M01AB" }],
      });
    });

    const result = await fetchCimaAtcCodes(
      2108,
      fetchImpl as unknown as typeof fetch,
    );

    expect(result).toEqual(new Set(["M01AB"]));
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0][0]).toBe(listUrl);
    expect(fetchImpl.mock.calls[0][1]).toMatchObject(expectedHeaders);
    expect(fetchImpl.mock.calls[1][0]).toBe(
      "https://cima.aemps.es/cima/rest/medicamento?nregistro=58976",
    );
    expect(fetchImpl.mock.calls[1][1]).toMatchObject(expectedHeaders);
  });

  it("encodes non-numeric nregistro in the detail request", async () => {
    const fetchImpl = createMockFetch((url) => {
      if (url === listUrl) {
        return mockResponse({ resultados: [{ nregistro: "334 295-9" }] });
      }
      return mockResponse({
        principiosActivos: [{ id: 2108 }],
        atcs: [{ codigo: "M01AB" }],
      });
    });

    await fetchCimaAtcCodes(2108, fetchImpl as unknown as typeof fetch);

    expect(fetchImpl.mock.calls[1][0]).toBe(
      "https://cima.aemps.es/cima/rest/medicamento?nregistro=334%20295-9",
    );
  });

  it("returns empty set on non-OK listing without requesting detail", async () => {
    const fetchImpl = createMockFetch(() => mockResponse(null, false));

    const result = await fetchCimaAtcCodes(
      2108,
      fetchImpl as unknown as typeof fetch,
    );

    expect(result).toEqual(new Set());
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("returns empty set when listing fetch rejects", async () => {
    const fetchImpl = createMockFetch(() => {
      throw new Error("network down");
    });

    const result = await fetchCimaAtcCodes(
      2108,
      fetchImpl as unknown as typeof fetch,
    );

    expect(result).toEqual(new Set());
  });

  it("returns empty set when listing JSON is malformed", async () => {
    const fetchImpl = createMockFetch(() => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError("Unexpected token");
      },
    }));

    const result = await fetchCimaAtcCodes(
      2108,
      fetchImpl as unknown as typeof fetch,
    );

    expect(result).toEqual(new Set());
  });

  it("returns empty set when listing has no resultados or is empty", async () => {
    for (const body of [{ totalFilas: 0, resultados: [] }, {}, null]) {
      const fetchImpl = createMockFetch(() => mockResponse(body));

      const result = await fetchCimaAtcCodes(
        2108,
        fetchImpl as unknown as typeof fetch,
      );

      expect(result).toEqual(new Set());
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it("returns empty set on non-OK detail response", async () => {
    const fetchImpl = createMockFetch((url) =>
      url === listUrl
        ? mockResponse({ resultados: [{ nregistro: "58976" }] })
        : mockResponse(null, false),
    );

    const result = await fetchCimaAtcCodes(
      2108,
      fetchImpl as unknown as typeof fetch,
    );

    expect(result).toEqual(new Set());
  });

  it("returns empty set when detail fetch rejects", async () => {
    const fetchImpl = createMockFetch((url) => {
      if (url === listUrl) {
        return mockResponse({ resultados: [{ nregistro: "58976" }] });
      }
      throw new Error("detail failed");
    });

    const result = await fetchCimaAtcCodes(
      2108,
      fetchImpl as unknown as typeof fetch,
    );

    expect(result).toEqual(new Set());
  });

  it("returns empty set when detail JSON is malformed", async () => {
    const fetchImpl = createMockFetch((url) =>
      url === listUrl
        ? mockResponse({ resultados: [{ nregistro: "58976" }] })
        : {
            ok: true,
            status: 200,
            json: async () => {
              throw new SyntaxError("Unexpected token");
            },
          },
    );

    const result = await fetchCimaAtcCodes(
      2108,
      fetchImpl as unknown as typeof fetch,
    );

    expect(result).toEqual(new Set());
  });

  it("returns empty set when detail active principle id mismatches", async () => {
    const fetchImpl = createMockFetch((url) =>
      url === listUrl
        ? mockResponse({ resultados: [{ nregistro: "58976" }] })
        : mockResponse({
            principiosActivos: [{ id: 999 }],
            atcs: [{ codigo: "M01AB" }],
          }),
    );

    const result = await fetchCimaAtcCodes(
      2108,
      fetchImpl as unknown as typeof fetch,
    );

    expect(result).toEqual(new Set());
  });
});
