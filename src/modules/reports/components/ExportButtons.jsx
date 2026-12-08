import { FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';
import { downloadReport } from '../../../api/reports.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { errorMessage } from '../../../utils/errors';

const FORMATS = [
  { value: 'xlsx', label: 'Excel', icon: FileSpreadsheet },
  { value: 'pdf', label: 'PDF', icon: FileText },
];

/**
 * Descarga el reporte con los filtros que se ven (reports.export). El archivo
 * lo arma el servidor con la misma tabla; si pasa del límite de filas, su
 * mensaje dice cómo reducirlo. Cada descarga queda en la auditoría.
 */
export function ExportButtons({ reportKey, filters, disabled }) {
  const [busy, setBusy] = useState(null); // formato en curso
  const [result, setResult] = useState(null); // { tone, text }

  const download = async (format) => {
    setBusy(format);
    setResult(null);
    try {
      const fileName = await downloadReport(reportKey, format, filters);
      setResult({ tone: 'success', text: `Se descargó ${fileName}.` });
    } catch (error) {
      // En un 422 (p. ej. más filas que el límite) lo útil está en el detalle: cuántas filas y cómo reducirlas.
      const details = error.status === 422 ? (error.details ?? []).map((d) => d.message).join(' ') : '';
      setResult({ tone: error.status === 422 ? 'warning' : 'danger', text: [errorMessage(error), details].filter(Boolean).join(' · ') });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rpt-export">
      <div className="rpt-export__buttons" role="group" aria-label="Exportar el reporte">
        {FORMATS.map((f) => (
          <Button
            key={f.value}
            variant="secondary"
            size="sm"
            icon={f.icon}
            loading={busy === f.value}
            disabled={disabled || Boolean(busy)}
            onClick={() => download(f.value)}
          >
            {f.label}
          </Button>
        ))}
      </div>
      {result && (
        <Alert tone={result.tone} onClose={() => setResult(null)}>
          {result.text}
        </Alert>
      )}
    </div>
  );
}
