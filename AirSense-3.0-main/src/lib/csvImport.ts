import Papa from 'papaparse';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMPORT_ROWS = 5000;
export const PREVIEW_ROW_LIMIT = 100;
export const IMPORT_BATCH_SIZE = 500;
export const MAX_SKIP_REASONS = 10;

export const LATITUDE_MIN = 6;
export const LATITUDE_MAX = 38;
export const LONGITUDE_MIN = 68;
export const LONGITUDE_MAX = 98;
export const METHANE_MIN_PPB = 500;
export const METHANE_MAX_PPB = 50000;

export type ParsedRow = Record<string, string>;

export interface ParseResult {
  columns: string[];
  rows: ParsedRow[];
  errors: string[];
}

export interface ValidatedObservation {
  location_name: string;
  latitude: number;
  longitude: number;
  methane_index: number;
  methane_unit: 'ppb';
  data_source: 'user_uploaded';
  observed_at: string;
}

export interface ValidationSummary {
  totalRows: number;
  validRows: ValidatedObservation[];
  skippedCount: number;
  skipReasons: string[];
}

export function parseFiniteNumber(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function parseValidTimestamp(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export function parseCsvContent(content: string): ParseResult {
  const result = Papa.parse<Record<string, unknown>>(content, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  });

  const columns = (result.meta.fields ?? []).filter((col) => col.length > 0);
  if (columns.length === 0 || result.data.length === 0) {
    return {
      columns: [],
      rows: [],
      errors: ['CSV file must have a header row and at least one data row.'],
    };
  }

  if (result.errors.length > 0) {
    const formatted = result.errors
      .slice(0, 5)
      .map((err) => (typeof err.row === 'number' ? `Row ${err.row + 1}: ${err.message}` : err.message));
    return {
      columns: [],
      rows: [],
      errors: formatted,
    };
  }

  if (result.data.length > MAX_IMPORT_ROWS) {
    return {
      columns: [],
      rows: [],
      errors: [
        `File contains ${result.data.length.toLocaleString()} rows, which exceeds the maximum limit of ${MAX_IMPORT_ROWS.toLocaleString()} rows.`,
      ],
    };
  }

  const rows: ParsedRow[] = result.data.map((rawRow) => {
    const normalized: ParsedRow = {};
    for (const col of columns) {
      const value = rawRow[col];
      normalized[col] = value === null || value === undefined ? '' : String(value).trim();
    }
    return normalized;
  });

  return { columns, rows, errors: [] };
}

export function parseJsonContent(content: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    return {
      columns: [],
      rows: [],
      errors: ['Invalid JSON format.'],
    };
  }

  const arr = Array.isArray(data) ? data : [data];
  const objectRows = arr.filter(
    (item): item is Record<string, unknown> =>
      typeof item === 'object' && item !== null && !Array.isArray(item),
  );

  if (objectRows.length === 0) {
    return {
      columns: [],
      rows: [],
      errors: ['JSON file is empty or does not contain valid row objects.'],
    };
  }

  if (objectRows.length > MAX_IMPORT_ROWS) {
    return {
      columns: [],
      rows: [],
      errors: [
        `File contains ${objectRows.length.toLocaleString()} rows, which exceeds the maximum limit of ${MAX_IMPORT_ROWS.toLocaleString()} rows.`,
      ],
    };
  }

  const columnSet = new Set<string>();
  for (const item of objectRows) {
    for (const key of Object.keys(item)) {
      if (key.trim().length > 0) columnSet.add(key.trim());
    }
  }
  const columns = Array.from(columnSet);

  const rows: ParsedRow[] = objectRows.map((rawRow) => {
    const normalized: ParsedRow = {};
    for (const col of columns) {
      const value = rawRow[col];
      normalized[col] = value === null || value === undefined ? '' : String(value).trim();
    }
    return normalized;
  });

  return { columns, rows, errors: [] };
}

export function validateImportRows(
  rows: ParsedRow[],
  columnMapping: Record<string, string>,
): ValidationSummary {
  const fieldToColumn: Record<string, string> = {};
  for (const [sourceCol, targetField] of Object.entries(columnMapping)) {
    if (targetField) {
      fieldToColumn[targetField] = sourceCol;
    }
  }

  const validRows: ValidatedObservation[] = [];
  const skipReasons: string[] = [];
  let skippedCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNumber = i + 1;
    const rowErrors: string[] = [];

    const latRaw = fieldToColumn.latitude ? row[fieldToColumn.latitude] : undefined;
    const lat = parseFiniteNumber(latRaw);
    if (lat === null || lat < LATITUDE_MIN || lat > LATITUDE_MAX) {
      rowErrors.push(`latitude must be between ${LATITUDE_MIN} and ${LATITUDE_MAX}`);
    }

    const lngRaw = fieldToColumn.longitude ? row[fieldToColumn.longitude] : undefined;
    const lng = parseFiniteNumber(lngRaw);
    if (lng === null || lng < LONGITUDE_MIN || lng > LONGITUDE_MAX) {
      rowErrors.push(`longitude must be between ${LONGITUDE_MIN} and ${LONGITUDE_MAX}`);
    }

    const methaneRaw = fieldToColumn.methane ? row[fieldToColumn.methane] : undefined;
    const methane = parseFiniteNumber(methaneRaw);
    if (methane === null || methane < METHANE_MIN_PPB || methane > METHANE_MAX_PPB) {
      rowErrors.push(
        `methane must be between ${METHANE_MIN_PPB.toLocaleString()} and ${METHANE_MAX_PPB.toLocaleString()} ppb`,
      );
    }

    const tsRaw = fieldToColumn.timestamp ? row[fieldToColumn.timestamp] : undefined;
    const observedAt = parseValidTimestamp(tsRaw);
    if (observedAt === null) {
      rowErrors.push('invalid or missing timestamp');
    }

    if (rowErrors.length > 0 || lat === null || lng === null || methane === null || observedAt === null) {
      skippedCount++;
      if (skipReasons.length < MAX_SKIP_REASONS) {
        skipReasons.push(`Row ${rowNumber}: ${rowErrors.join('; ')}`);
      }
      continue;
    }

    validRows.push({
      location_name: 'User Upload',
      latitude: lat,
      longitude: lng,
      methane_index: methane,
      methane_unit: 'ppb',
      data_source: 'user_uploaded',
      observed_at: observedAt,
    });
  }

  return {
    totalRows: rows.length,
    validRows,
    skippedCount,
    skipReasons,
  };
}

export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  if (chunkSize <= 0) return [items];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}
