import { useState, useRef, useMemo, type ChangeEvent } from 'react';
import {
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  X,
  Download,
  ArrowRight,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { INDIA_CITIES } from '@/data/indiaData';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { PageHeader } from '@/components/ui/PageHeader';
import { usePageTitle } from '@/hooks/usePageTitle';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_IMPORT_ROWS,
  PREVIEW_ROW_LIMIT,
  IMPORT_BATCH_SIZE,
  parseCsvContent,
  parseJsonContent,
  validateImportRows,
  chunkArray,
  type ParsedRow,
} from '@/lib/csvImport';

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  if (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    typeof (err as { message: unknown }).message === 'string'
  ) {
    return (err as { message: string }).message;
  }
  return fallback;
}

export function DataUploadPage() {
  usePageTitle('Data upload');
  const { user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'validating' | 'validated' | 'importing' | 'imported' | 'error'>('idle');
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [importedCount, setImportedCount] = useState<number>(0);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const EXPECTED_COLUMNS = [
    'timestamp',
    'latitude',
    'longitude',
    'methane',
    'aqi',
    'temperature',
    'humidity',
    'wind_speed',
    'wind_direction',
  ];

  const validationSummary = useMemo(
    () => validateImportRows(rows, columnMapping),
    [rows, columnMapping],
  );

  const handleFile = (f: File) => {
    setFile(f);
    setStatus('validating');
    setErrors([]);
    setRows([]);
    setColumns([]);
    setImportedCount(0);

    if (f.size > MAX_FILE_SIZE_BYTES) {
      const sizeMb = (f.size / (1024 * 1024)).toFixed(2);
      setErrors([`File size (${sizeMb} MB) exceeds the maximum limit of 5 MB.`]);
      setStatus('error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result;
      if (typeof content !== 'string') {
        setErrors(['Failed to read file contents.']);
        setStatus('error');
        return;
      }

      const isJson = f.name.toLowerCase().endsWith('.json');
      const parsed = isJson ? parseJsonContent(content) : parseCsvContent(content);

      if (parsed.errors.length > 0) {
        setErrors(parsed.errors);
        setStatus('error');
        return;
      }

      setColumns(parsed.columns);
      setRows(parsed.rows);

      const initialMapping: Record<string, string> = {};
      parsed.columns.forEach((c) => {
        const match = EXPECTED_COLUMNS.find((ec) => ec.toLowerCase() === c.toLowerCase());
        if (match) initialMapping[c] = match;
      });
      setColumnMapping(initialMapping);
      setStatus('validated');
    };
    reader.onerror = () => {
      setErrors(['Failed to read file.']);
      setStatus('error');
    };
    reader.readAsText(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f && (f.name.toLowerCase().endsWith('.csv') || f.name.toLowerCase().endsWith('.json'))) {
      handleFile(f);
    } else {
      setErrors(['Please upload a CSV or JSON file.']);
      setStatus('error');
    }
  };

  const handleImport = async () => {
    if (!user) return;
    if (validationSummary.validRows.length === 0) {
      setErrors(['No valid rows to import. Please check your column mapping and row data.']);
      setStatus('error');
      return;
    }

    setStatus('importing');
    setErrors([]);
    let datasetId: string | null = null;

    try {
      if (user.id.startsWith('guest-')) {
        // Guest demo session: simulate import without hitting Postgres foreign key constraint
        await new Promise((res) => setTimeout(res, 500));
        setImportedCount(validationSummary.validRows.length);
        setStatus('imported');
        return;
      }

      // Save dataset metadata as 'validated' first; mark 'imported' only after all batches succeed
      const { data: insertedDataset, error: metaError } = await supabase
        .from('uploaded_datasets')
        .insert({
          user_id: user.id,
          filename: file?.name ?? 'unknown',
          file_type: file?.name.toLowerCase().endsWith('.json') ? 'json' : 'csv',
          file_size: file?.size ?? null,
          row_count: validationSummary.validRows.length,
          columns,
          column_mapping: columnMapping,
          status: 'validated',
          description: 'User-uploaded environmental dataset',
        })
        .select('id')
        .single();

      if (metaError) throw metaError;
      datasetId = insertedDataset.id;

      // Insert valid observations in batches of 500
      const batches = chunkArray(validationSummary.validRows, IMPORT_BATCH_SIZE);
      for (const batch of batches) {
        const { error: batchError } = await supabase.from('methane_observations').insert(batch);
        if (batchError) throw batchError;
      }

      const { error: statusUpdateError } = await supabase
        .from('uploaded_datasets')
        .update({ status: 'imported' })
        .eq('id', datasetId);

      if (statusUpdateError) throw statusUpdateError;

      setImportedCount(validationSummary.validRows.length);
      setStatus('imported');
    } catch (err) {
      if (datasetId) {
        await supabase
          .from('uploaded_datasets')
          .update({ status: 'error' })
          .eq('id', datasetId);
      }
      setErrors([getErrorMessage(err, 'Import failed.')]);
      setStatus('error');
    }
  };

  const downloadDemoCSV = () => {
    const header = EXPECTED_COLUMNS.join(',');
    const lines = [header];
    for (let i = 0; i < 20; i++) {
      const city = INDIA_CITIES[i % INDIA_CITIES.length];
      const ts = new Date(Date.now() - i * 3600000).toISOString();
      lines.push([
        ts,
        city.latitude.toFixed(4),
        city.longitude.toFixed(4),
        Math.round(1900 + Math.random() * 500),
        Math.round(50 + Math.random() * 200),
        Math.round(20 + Math.random() * 15),
        Math.round(40 + Math.random() * 40),
        (Math.random() * 20).toFixed(1),
        Math.round(Math.random() * 360),
      ].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'airsense_demo_dataset.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setFile(null);
    setRows([]);
    setColumns([]);
    setErrors([]);
    setStatus('idle');
    setColumnMapping({});
    setImportedCount(0);
  };

  return (
    <div className="page-shell max-w-4xl space-y-5">
      <PageHeader
        title="Data upload"
        description="Import CSV or JSON environmental datasets for analysis"
        actions={
          <button onClick={downloadDemoCSV} className="btn-secondary !py-1.5 !px-3 text-[13px]">
            <Download className="w-3.5 h-3.5" /> Sample dataset
          </button>
        }
      />

      {status === 'idle' || status === 'error' ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`surface rounded-2xl p-12 border-2 border-dashed cursor-pointer transition-all duration-200 ${
            dragOver
              ? 'border-[var(--color-primary-bg)] bg-[var(--color-primary-soft)]'
              : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.json"
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          <div className="text-center">
            <p className="kicker mb-3">Step 1 — Upload</p>
            <div className="p-4 rounded-full bg-[var(--color-primary-soft)] w-fit mx-auto mb-4">
              <Upload className="w-7 h-7 text-[var(--color-primary-text)]" strokeWidth={1.75} />
            </div>
            <p className="font-semibold mb-1">Drop your file here or click to browse</p>
            <p className="text-sm text-muted">
              Supports CSV and JSON files (max 5 MB, {MAX_IMPORT_ROWS.toLocaleString()} rows)
            </p>
          </div>
        </div>
      ) : null}

      {errors.length > 0 && (
        <div className="surface p-4 border-error-500/30">
          {errors.map((err, i) => (
            <div key={i} className="flex items-center gap-2 text-sm text-error-500 mb-1">
              <AlertCircle className="w-4 h-4" /> {err}
            </div>
          ))}
          <button onClick={reset} className="btn-secondary text-sm mt-3">Try Again</button>
        </div>
      )}

      {status === 'validated' && (
        <>
          {/* File info */}
          <div className="surface p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileText className="w-8 h-8 text-primary-500" />
              <div>
                <p className="font-medium text-sm">{file?.name}</p>
                <p className="text-xs text-muted">{rows.length} rows · {columns.length} columns</p>
              </div>
            </div>
            <button onClick={reset} className="p-1.5 rounded-lg hover:bg-[var(--color-surface-2)]">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Column mapping */}
          <div className="surface p-5">
            <p className="kicker mb-1.5">Step 2 — Column mapping</p>
            <p className="text-[13px] text-secondary mb-4">Map your dataset columns to AirSense fields. Auto-detected columns are pre-filled.</p>
            <div className="space-y-3 sm:space-y-2">
              {columns.map((col) => (
                <div key={col} className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                  <span className="text-sm font-medium sm:w-1/3 truncate">{col}</span>
                  <ArrowRight className="w-4 h-4 text-muted flex-shrink-0 hidden sm:block" />
                  <select
                    value={columnMapping[col] ?? ''}
                    onChange={(e) => setColumnMapping({ ...columnMapping, [col]: e.target.value })}
                    className="input-field text-sm flex-1"
                  >
                    <option value="">— Skip —</option>
                    {EXPECTED_COLUMNS.map((ec) => (
                      <option key={ec} value={ec}>{ec}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Validation Summary */}
          <div className="surface p-5 space-y-3">
            <p className="kicker">Validation summary</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-[var(--color-surface-2)]">
                <p className="text-xs text-muted">Total rows</p>
                <p className="font-semibold text-base">{validationSummary.totalRows.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-lg bg-[var(--color-surface-2)]">
                <p className="text-xs text-muted">Valid rows</p>
                <p className="font-semibold text-base text-success-500">
                  {validationSummary.validRows.length.toLocaleString()}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[var(--color-surface-2)]">
                <p className="text-xs text-muted">Skipped rows</p>
                <p className="font-semibold text-base text-error-500">
                  {validationSummary.skippedCount.toLocaleString()}
                </p>
              </div>
            </div>
            {validationSummary.skipReasons.length > 0 && (
              <div className="text-xs text-muted space-y-1 pt-1">
                <p className="font-medium text-secondary">
                  First {validationSummary.skipReasons.length} skip reason
                  {validationSummary.skipReasons.length === 1 ? '' : 's'}:
                </p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {validationSummary.skipReasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Preview */}
          <div className="surface p-5">
            <p className="kicker mb-1.5">Step 3 — Preview</p>
            <p className="text-[13px] text-secondary flex items-center gap-2 mb-3">
              Data preview (first {Math.min(rows.length, PREVIEW_ROW_LIMIT)} of {rows.length.toLocaleString()} rows)
            </p>
            <div className="overflow-auto max-h-80 scrollbar-thin">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)]">
                    {columns.map((c) => (
                      <th key={c} className="text-left p-2 font-semibold whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, PREVIEW_ROW_LIMIT).map((row, i) => (
                    <tr key={i} className="border-b border-[var(--color-border)]">
                      {columns.map((c) => (
                        <td key={c} className="p-2 whitespace-nowrap text-muted">{row[c]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <button
            onClick={handleImport}
            disabled={validationSummary.validRows.length === 0}
            className="btn-primary w-full py-3 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCircle className="w-5 h-5" /> Import {validationSummary.validRows.length.toLocaleString()} Valid Row
            {validationSummary.validRows.length === 1 ? '' : 's'}
          </button>
        </>
      )}

      {status === 'importing' && (
        <div className="surface rounded-2xl p-8 text-center space-y-4">
          <div className="animate-spin w-8 h-8 border-2 border-[var(--color-primary-bg)] border-t-transparent rounded-full mx-auto" />
          <p className="text-sm font-medium">Validating and importing batch…</p>
          <div className="max-w-xs mx-auto h-1.5 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-[var(--color-primary-bg)] animate-pulse" />
          </div>
        </div>
      )}

      {status === 'imported' && (
        <div className="surface p-8 text-center">
          <CheckCircle className="w-12 h-12 text-success-500 mx-auto mb-3" />
          <h3 className="font-semibold text-lg mb-1">Import Successful!</h3>
          <p className="text-sm text-muted mb-4">
            {importedCount.toLocaleString()} valid row{importedCount === 1 ? '' : 's'} imported and available for analysis.
          </p>
          <button onClick={reset} className="btn-secondary">Upload Another File</button>
        </div>
      )}

      <div className="surface p-4">
        <h3 className="text-sm font-semibold mb-2">Expected CSV Format</h3>
        <p className="text-xs text-muted mb-2">Columns: timestamp, latitude, longitude, methane, aqi, temperature, humidity, wind_speed, wind_direction</p>
        <DemoBadge show={true} label="Reference dataset for download" />
      </div>
    </div>
  );
}
