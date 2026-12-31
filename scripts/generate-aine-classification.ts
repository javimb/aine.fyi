import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { XMLParser } from "fast-xml-parser";
import { execSync } from "node:child_process";
import {
  type Level,
  classifyPrincipio,
  mergeAtcCodes,
  updateReadmeMarker,
} from "./classify-utils";

const AEMPS_URL = "https://listadomedicamentos.aemps.gob.es/prescripcion.zip";
const CIMA_BASE_URL = "https://cima.aemps.es/cima/rest";
const CIMA_HEADERS = {
  Accept: "application/json",
  "User-Agent": "Mozilla/5.0",
};

function downloadZip(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const attempt = (attemptUrl: string) => {
      https
        .get(attemptUrl, (res) => {
          const statusCode = res.statusCode ?? 0;
          if (statusCode >= 300 && statusCode < 400 && res.headers.location) {
            downloadZip(res.headers.location).then(resolve, reject);
            return;
          }
          if (statusCode !== 200) {
            reject(
              new Error(
                `Download failed with status ${statusCode} from ${attemptUrl}`,
              ),
            );
            return;
          }
          const chunks: Buffer[] = [];
          res.on("data", (chunk) => chunks.push(chunk));
          res.on("end", () => resolve(Buffer.concat(chunks)));
          res.on("error", reject);
        })
        .on("error", reject);
    };
    attempt(url);
  });
}

function extractZip(buffer: Buffer, destDir: string): void {
  const zipPath = path.join(destDir, "prescripcion.zip");
  fs.writeFileSync(zipPath, buffer);
  execSync(`unzip -o "${zipPath}" -d "${destDir}"`, { stdio: "pipe" });
  fs.unlinkSync(zipPath);
}

export function parsePrincipios(
  xmlDir: string,
): Map<number, { name: string; code: string }> {
  const filePath = path.join(xmlDir, "DICCIONARIO_PRINCIPIOS_ACTIVOS.xml");
  if (!fs.existsSync(filePath)) {
    console.error(`Missing file: ${filePath}`);
    process.exit(1);
  }
  const parser = new XMLParser();
  const xml = fs.readFileSync(filePath, "utf-8");
  const parsed = parser.parse(xml);

  const root = parsed["aemps_prescripcion_principios_activos"];
  if (!root || !root.principiosactivos) {
    console.error(
      "Missing expected element <principiosactivos> in DICCIONARIO_PRINCIPIOS_ACTIVOS.xml",
    );
    process.exit(1);
  }

  const entries = root.principiosactivos;
  const items: Array<{
    nroprincipioactivo: number;
    principioactivo: string;
    codigoprincipioactivo?: string;
  }> = Array.isArray(entries) ? entries : [entries];

  const map = new Map<number, { name: string; code: string }>();
  for (const entry of items) {
    const nro = Number(entry.nroprincipioactivo);
    const name = String(entry.principioactivo).toUpperCase().trim();
    const code = String(entry.codigoprincipioactivo ?? "").trim();
    if (nro && name) {
      map.set(nro, { name, code });
    }
  }
  return map;
}

export function cimaPrincipioId(codigo: string): number | null {
  const match = codigo.trim().match(/^(\d+)/);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isFinite(id) && id > 0 ? id : null;
}

export function selectCimaNregistro(resultados: unknown): string | null {
  if (!Array.isArray(resultados)) return null;

  const numeric: Array<{ value: string; n: number }> = [];
  const nonNumeric: string[] = [];

  for (const entry of resultados) {
    if (entry === null || typeof entry !== "object") continue;
    const raw = (entry as { nregistro?: unknown }).nregistro;
    if (typeof raw !== "string" && typeof raw !== "number") continue;
    const value = String(raw).trim();
    if (!value) continue;
    const n = Number(value);
    if (Number.isFinite(n)) {
      numeric.push({ value, n });
    } else {
      nonNumeric.push(value);
    }
  }

  numeric.sort((a, b) => a.n - b.n);
  nonNumeric.sort((a, b) => a.localeCompare(b));

  const firstNumeric = numeric[0];
  if (firstNumeric) return firstNumeric.value;
  return nonNumeric[0] ?? null;
}

export function extractCimaAtcCodes(
  detail: unknown,
  cimaId: number,
): Set<string> {
  const empty = new Set<string>();
  if (detail === null || typeof detail !== "object") return empty;

  const record = detail as { principiosActivos?: unknown; atcs?: unknown };
  const principiosActivos = record.principiosActivos;
  if (!Array.isArray(principiosActivos)) return empty;

  const idMatches = principiosActivos.some(
    (pa) =>
      pa !== null &&
      typeof pa === "object" &&
      Number((pa as { id?: unknown }).id) === cimaId,
  );
  if (!idMatches) return empty;

  const atcs = record.atcs;
  if (!Array.isArray(atcs)) return empty;

  const codes = new Set<string>();
  for (const atc of atcs) {
    if (atc === null || typeof atc !== "object") continue;
    const code = String((atc as { codigo?: unknown }).codigo ?? "").trim();
    if (code) codes.add(code);
  }
  return codes;
}

export async function fetchCimaAtcCodes(
  cimaId: number,
  fetchImpl: typeof fetch = fetch,
): Promise<Set<string>> {
  try {
    const listRes = await fetchImpl(
      `${CIMA_BASE_URL}/medicamentos?idpractiv1=${cimaId}&npactiv=1`,
      { headers: CIMA_HEADERS },
    );
    if (!listRes.ok) return new Set();
    const listBody: unknown = await listRes.json();
    const resultados =
      listBody !== null && typeof listBody === "object"
        ? (listBody as { resultados?: unknown }).resultados
        : undefined;
    const nregistro = selectCimaNregistro(resultados);
    if (!nregistro) return new Set();

    const detailRes = await fetchImpl(
      `${CIMA_BASE_URL}/medicamento?nregistro=${encodeURIComponent(nregistro)}`,
      { headers: CIMA_HEADERS },
    );
    if (!detailRes.ok) return new Set();
    const detail: unknown = await detailRes.json();
    return extractCimaAtcCodes(detail, cimaId);
  } catch {
    return new Set();
  }
}

function parsePrescripcion(xmlDir: string): Map<number, Set<string>> {
  const filePath = path.join(xmlDir, "Prescripcion.xml");
  if (!fs.existsSync(filePath)) {
    console.error(`Missing file: ${filePath}`);
    process.exit(1);
  }
  const parser = new XMLParser({
    ignoreAttributes: false,
    isArray: (tagName: string) =>
      ["composicion_pa", "atc", "prescription"].includes(tagName),
  });
  const xml = fs.readFileSync(filePath, "utf-8");
  const parsed = parser.parse(xml);

  const root = parsed["aemps_prescripcion"];
  if (!root || !root.prescription) {
    console.error(
      "Missing expected element <prescription> in Prescripcion.xml",
    );
    process.exit(1);
  }

  const medicamentos = root.prescription;

  const principioToAtc = new Map<number, Set<string>>();
  const principioAtcFromSingle = new Map<number, Set<string>>();
  const principioAtcFromCombo = new Map<number, Set<string>>();

  for (const med of medicamentos) {
    const atcEntries = med.atc;
    if (!atcEntries || !Array.isArray(atcEntries)) continue;

    const atcCodes = new Set<string>();
    for (const atcEntry of atcEntries) {
      const code = String(atcEntry.cod_atc ?? "").trim();
      if (code) atcCodes.add(code);
    }
    if (atcCodes.size === 0) continue;

    const ff = med.formasfarmaceuticas;
    if (!ff) continue;

    const composicion = ff.composicion_pa;
    if (!composicion) continue;

    const paList = Array.isArray(composicion) ? composicion : [composicion];
    const paCodes: number[] = [];
    for (const pa of paList) {
      const paCode = Number(pa.cod_principio_activo);
      if (paCode) paCodes.push(paCode);
    }

    const targetMap =
      paCodes.length === 1 ? principioAtcFromSingle : principioAtcFromCombo;
    for (const paCode of paCodes) {
      if (!targetMap.has(paCode)) {
        targetMap.set(paCode, new Set());
      }
      for (const code of atcCodes) {
        targetMap.get(paCode)!.add(code);
      }
    }
  }

  const allPrincipioCodes = new Set([
    ...principioAtcFromSingle.keys(),
    ...principioAtcFromCombo.keys(),
  ]);
  for (const code of allPrincipioCodes) {
    const singleAtc = principioAtcFromSingle.get(code) ?? new Set();
    const comboAtc = principioAtcFromCombo.get(code) ?? new Set();
    const merged = mergeAtcCodes(
      singleAtc,
      comboAtc,
      code,
      principioAtcFromSingle,
    );
    principioToAtc.set(code, merged);
  }

  return principioToAtc;
}

export function parseAtcDictionary(xmlDir: string): Map<string, string> {
  const filePath = path.join(xmlDir, "DICCIONARIO_ATC.xml");
  if (!fs.existsSync(filePath)) {
    console.error(`Missing file: ${filePath}`);
    process.exit(1);
  }
  const parser = new XMLParser();
  const xml = fs.readFileSync(filePath, "utf-8");
  const parsed = parser.parse(xml);

  const root = parsed["aemps_prescripcion_atc"] ?? parsed["aemps_atc"];
  if (!root) {
    console.error("Missing expected root element in DICCIONARIO_ATC.xml");
    process.exit(1);
  }

  const entries = root.atc ?? root.atcs;
  if (!entries) {
    console.error("Missing expected element <atc> in DICCIONARIO_ATC.xml");
    process.exit(1);
  }

  const items = Array.isArray(entries) ? entries : [entries];
  const map = new Map<string, string>();

  for (const entry of items) {
    const code = String(entry.codigoatc ?? entry.cod_atc ?? "").trim();
    const description = String(
      entry.descatc ?? entry.des_atc ?? entry.descripcion ?? entry.nombre ?? "",
    ).trim();
    if (code && description) {
      map.set(code, description);
    }
  }

  return map;
}

export function buildFamilyMap(
  atcDictionary: Map<string, string>,
): Record<string, string> {
  const familyMap: Record<string, string> = {};

  for (const [code, description] of atcDictionary) {
    if (code.length === 5 && code.startsWith("M01A")) {
      const stripped = description.replace(/^[A-Z0-9]+\s*[-–]\s*/, "");
      familyMap[code] = stripped;
    }
  }

  for (const [code, description] of atcDictionary) {
    if (code === "N02BA") {
      const stripped = description.replace(/^[A-Z0-9]+\s*[-–]\s*/, "");
      familyMap["N02BA"] = stripped;
      break;
    }
  }

  return familyMap;
}

export function generateTsFile(
  classification: Map<string, { level: Level; family: string }>,
  date: string,
): string {
  const entries = Array.from(classification.entries()).sort(([a], [b]) =>
    a.localeCompare(b),
  );

  const lines: string[] = [
    "// Auto-generated by scripts/generate-aine-classification.ts",
    "// DO NOT EDIT MANUALLY - run npm run generate-aines to update",
    "",
    'import { z } from "zod";',
    'import { LevelSchema, PrincipleInfoSchema, PrincipleClassificationSchema } from "./aine-classification.schema";',
    "",
    "export type Level = z.infer<typeof LevelSchema>;",
    "export type PrincipleInfo = z.infer<typeof PrincipleInfoSchema>;",
    "export type PrincipleClassification = z.infer<typeof PrincipleClassificationSchema>;",
    "",
    "export const principioClassification: PrincipleClassification = {",
  ];

  for (const [name, info] of entries) {
    lines.push(
      `  "${name}": { level: "${info.level}", family: "${info.family}" },`,
    );
  }

  lines.push("};");
  lines.push(`export const lastUpdated = "${date}";`);
  lines.push(
    "export const validatedClassification = PrincipleClassificationSchema.parse(principioClassification);",
  );
  lines.push("");

  return lines.join("\n");
}

async function main() {
  console.log("Downloading prescripcion.zip from AEMPS...");
  const zipBuffer = await downloadZip(AEMPS_URL);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aine-classification-"));

  try {
    console.log("Extracting zip...");
    extractZip(zipBuffer, tmpDir);

    console.log("Parsing XML files...");
    const principios = parsePrincipios(tmpDir);
    console.log(`Found ${principios.size} principio activos`);

    const principioToAtc = parsePrescripcion(tmpDir);
    console.log(`Found ATC mappings for ${principioToAtc.size} principios`);

    const atcDictionary = parseAtcDictionary(tmpDir);
    console.log(`Found ${atcDictionary.size} ATC entries in dictionary`);

    const familyMap = buildFamilyMap(atcDictionary);
    console.log("ATC family mapping (from DICCIONARIO_ATC.xml):");
    for (const [prefix, name] of Object.entries(familyMap).sort()) {
      console.log(`  ${prefix}: ${name}`);
    }

    const classification = new Map<string, { level: Level; family: string }>();

    let redCount = 0;
    let amberCount = 0;
    let greenCount = 0;
    let yellowCount = 0;

    const cimaCache = new Map<number, Set<string>>();
    let cimaFallbackCount = 0;

    for (const [nro, principio] of principios) {
      let atcCodes = principioToAtc.get(nro);
      if ((!atcCodes || atcCodes.size === 0) && principio.code) {
        const cimaId = cimaPrincipioId(principio.code);
        if (cimaId !== null) {
          let cached = cimaCache.get(cimaId);
          if (!cached) {
            cached = await fetchCimaAtcCodes(cimaId);
            cimaCache.set(cimaId, cached);
          }
          if (cached.size > 0) {
            atcCodes = cached;
            cimaFallbackCount++;
          }
        }
      }

      const result = classifyPrincipio(atcCodes, familyMap);
      classification.set(principio.name, result);

      if (result.level === "RED") redCount++;
      else if (result.level === "AMBER") amberCount++;
      else if (result.level === "GREEN") greenCount++;
      else yellowCount++;
    }

    console.log(
      `Classified ${classification.size} principios: RED=${redCount}, AMBER=${amberCount}, GREEN=${greenCount}, YELLOW=${yellowCount}`,
    );
    console.log(
      `CIMA fallback supplied ATC codes for ${cimaFallbackCount} principios`,
    );

    const spotChecks: Array<[string, Level]> = [
      ["IBUPROFENO", "RED"],
      ["DICLOFENACO", "RED"],
      ["PIROXICAM", "RED"],
      ["ACETILSALICILICO ACIDO", "AMBER"],
      ["PARACETAMOL", "GREEN"],
    ];

    for (const [name, expectedLevel] of spotChecks) {
      const info = classification.get(name);
      if (!info) {
        console.error(`Spot check FAILED: ${name} not found in classification`);
        process.exit(1);
      }
      if (info.level !== expectedLevel) {
        console.error(
          `Spot check FAILED: ${name} level is ${info.level}, expected ${expectedLevel}`,
        );
        process.exit(1);
      }
      console.log(`Spot check OK: ${name} → ${info.level}/${info.family}`);
    }

    if (yellowCount === 0) {
      console.error(
        "Spot check FAILED: expected at least one YELLOW entry (unknown principios)",
      );
      process.exit(1);
    }
    if (redCount === 0) {
      console.error("Spot check FAILED: expected at least one RED entry");
      process.exit(1);
    }
    if (amberCount === 0) {
      console.error("Spot check FAILED: expected at least one AMBER entry");
      process.exit(1);
    }

    for (const [name, info] of classification) {
      if (info.level === "RED" && info.family === "") {
        console.error(`Spot check FAILED: ${name} is RED but has empty family`);
        process.exit(1);
      }
      if (info.level === "AMBER" && info.family === "") {
        console.error(
          `Spot check FAILED: ${name} is AMBER but has empty family`,
        );
        process.exit(1);
      }
    }
    console.log("Spot check OK: all RED/AMBER entries have non-empty family");

    const date = new Date().toISOString().slice(0, 10);
    const tsContent = generateTsFile(classification, date);
    const scriptDir = path.dirname(new URL(import.meta.url).pathname);
    const outputPath = path.resolve(
      scriptDir,
      "../data/aine-classification.ts",
    );
    fs.writeFileSync(outputPath, tsContent, "utf-8");
    console.log(`Written ${outputPath}`);

    const readmePath = path.resolve(scriptDir, "../README.md");
    const readmeContent = fs.readFileSync(readmePath, "utf-8");
    const updatedReadme = updateReadmeMarker(readmeContent, date);
    fs.writeFileSync(readmePath, updatedReadme, "utf-8");
    console.log(`Updated ${readmePath}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const _scriptPath = new URL(import.meta.url).pathname;
if (
  process.argv[1] &&
  process.argv[1].endsWith("generate-aine-classification.ts")
) {
  main().catch((err) => {
    console.error("Error:", err.message);
    process.exit(1);
  });
}
