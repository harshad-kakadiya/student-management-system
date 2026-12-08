import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Minus, Plus } from 'lucide-react';
import { AdmissionSheet, ResultSheet } from './sheets.jsx';
import { downloadAdmissionFormPdf } from '../../utils/admissionFormPdf.js';
import { useToast } from '../../context/ToastContext.jsx';
import { getErrorMessage } from '../../utils/helpers.js';
import { Spinner } from '../common/States.jsx';

const PAPER_W = 724;
const PAPER_H = 1024;

/**
 * Live preview pane — same structure as the original app:
 *   .preview-pane > .preview-toolbar (+ .zoom) + .preview-scroll > .page-label + .paper > transform-scaled sheet
 * To swap in different sheets pass `PageOne` / `PageTwo` components that accept `{ data }`.
 */
export default function FormPreviewPane({ data, PageOne = AdmissionSheet, PageTwo = ResultSheet, className = '' }) {
  const toast = useToast();
  const [zoom, setZoom] = useState(1);
  const [paneWidth, setPaneWidth] = useState(860);
  const [downloading, setDownloading] = useState(false);
  const paneRef = useRef(null);

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return undefined;
    const observer = new ResizeObserver(() => setPaneWidth(pane.clientWidth));
    observer.observe(pane);
    setPaneWidth(pane.clientWidth);
    return () => observer.disconnect();
  }, []);

  const fitScale = useMemo(() => Math.min(1.15, Math.max(0.42, (paneWidth - 56) / PAPER_W)), [paneWidth]);
  const scale = fitScale * zoom;

  const handleDownloadPdf = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadAdmissionFormPdf(data);
      toast.success('Admission form PDF downloaded.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not download the admission form PDF.'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className={`preview-pane ${className}`} ref={paneRef} aria-label="Live form preview">
      <div className="preview-toolbar">
        <div>
          <strong>Live preview</strong>
          <span>Updates as you type</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-secondary btn-sm inline-flex items-center gap-1.5"
            onClick={handleDownloadPdf}
            disabled={downloading}
            title="Download filled admission form as PDF"
          >
            {downloading ? <Spinner className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
            Download PDF
          </button>
          <div className="zoom">
            <button type="button" onClick={() => setZoom((v) => Math.max(0.7, Number((v - 0.1).toFixed(2))))} aria-label="Zoom out">
              <Minus size={14} />
            </button>
            <button type="button" onClick={() => setZoom(1)} title="Reset zoom">
              {Math.round(scale * 100)}%
            </button>
            <button type="button" onClick={() => setZoom((v) => Math.min(1.6, Number((v + 0.1).toFixed(2))))} aria-label="Zoom in">
              <Plus size={14} />
            </button>
          </div>
        </div>
      </div>
      <div className="preview-scroll">
        <p className="page-label">Page 1 · Admission form</p>
        <div className="paper" style={{ width: PAPER_W * scale, height: PAPER_H * scale }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: PAPER_W, height: PAPER_H }}>
            <PageOne data={data} />
          </div>
        </div>
        <p className="page-label">Page 2 · Instructions, marks and notes</p>
        <div className="paper" style={{ width: PAPER_W * scale, height: PAPER_H * scale }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: PAPER_W, height: PAPER_H }}>
            <PageTwo data={data} />
          </div>
        </div>
      </div>
    </section>
  );
}
