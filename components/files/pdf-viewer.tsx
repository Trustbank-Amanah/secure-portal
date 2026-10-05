// components/files/pdf-viewer.tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { PdfWatermark } from './pdf-watermark';

type PdfDocument = {
  numPages: number;
  getPage: (n: number) => Promise<{
    getViewport: (opts: { scale: number }) => { width: number; height: number };
    render: (opts: {
      canvasContext: CanvasRenderingContext2D;
      viewport: { width: number; height: number };
    }) => { promise: Promise<void> };
  }>;
};

interface Props {
  url: string;
  watermark: { email: string; viewedAt: string } | null;
}

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;

export function PdfViewer({ url, watermark }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<PdfDocument | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [maximized, setMaximized] = useState(false);

  // --- Load the PDF ---
  useEffect(() => {
    let cancelled = false;
    setPdf(null);
    setError(null);
    setPage(1);

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

        const loaded = (await pdfjs.getDocument({ url }).promise) as unknown as PdfDocument;
        if (cancelled) return;
        setPdf(loaded);
      } catch (err) {
        console.error('[pdf-viewer] load failed', err);
        if (!cancelled) setError('Could not load document.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url]);

  // --- Render the current page ---
  useEffect(() => {
    if (!pdf || !containerRef.current) return;
    let cancelled = false;

    (async () => {
      setRendering(true);
      try {
        const p = await pdf.getPage(page);
        const container = containerRef.current;
        if (!container || cancelled) return;

        const baseViewport = p.getViewport({ scale: 1 });
        // In maximized mode, don't fit-to-width: let the zoom controls drive
        // the size, and center the canvas.
        const available = container.clientWidth - 32;
        const fitScale = available / baseViewport.width;
        const scale = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, fitScale * zoom));
        const viewport = p.getViewport({ scale });

        container.innerHTML = '';
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        canvas.style.display = 'block';
        container.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas context unavailable');

        await p.render({ canvasContext: ctx, viewport }).promise;
      } catch (err) {
        console.error('[pdf-viewer] render failed', err);
        if (!cancelled) setError('Could not render page.');
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdf, page, zoom, maximized]);

  // --- Escape exits maximize ---
  useEffect(() => {
    if (!maximized) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMaximized(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximized]);

  const zoomIn = () => setZoom((z) => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2)));
  const zoomOut = () => setZoom((z) => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2)));
  const zoomFit = () => setZoom(1);

  if (error) {
    return (
      <div className="flex h-[70vh] items-center justify-center rounded-lg border border-slate-200 bg-white">
        <p className="text-sm text-slate-500">{error}</p>
      </div>
    );
  }

  if (!pdf) {
    return (
      <div className="flex h-[70vh] items-center justify-center rounded-lg border border-slate-200 bg-white">
        <p className="text-sm text-slate-500">Loading document…</p>
      </div>
    );
  }

  // Outer wrapper: in-page or maximized overlay
  const wrapperClass = maximized
    ? 'fixed inset-0 z-[60] flex flex-col bg-slate-900/95'
    : 'overflow-hidden rounded-lg border border-slate-200 bg-white';

  return (
    <div className={wrapperClass}>
      {/* Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 ${
          maximized ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-white'
        }`}
      >
        <div className={`text-xs ${maximized ? 'text-slate-300' : 'text-slate-500'}`}>
          Page {page} of {pdf.numPages}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <ToolbarButton onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || rendering} dark={maximized}>
            ‹ Prev
          </ToolbarButton>
          <ToolbarButton onClick={() => setPage((p) => Math.min(pdf.numPages, p + 1))} disabled={page >= pdf.numPages || rendering} dark={maximized}>
            Next ›
          </ToolbarButton>

          <span className={`mx-1 h-4 w-px ${maximized ? 'bg-slate-600' : 'bg-slate-200'}`} aria-hidden />

          <ToolbarButton onClick={zoomOut} disabled={zoom <= ZOOM_MIN || rendering} dark={maximized} aria-label="Zoom out">
            −
          </ToolbarButton>
          <span className={`min-w-[3rem] text-center text-xs ${maximized ? 'text-slate-200' : 'text-slate-600'}`}>
            {Math.round(zoom * 100)}%
          </span>
          <ToolbarButton onClick={zoomIn} disabled={zoom >= ZOOM_MAX || rendering} dark={maximized} aria-label="Zoom in">
            +
          </ToolbarButton>
          <ToolbarButton onClick={zoomFit} disabled={zoom === 1 || rendering} dark={maximized}>
            Fit
          </ToolbarButton>

          <span className={`mx-1 h-4 w-px ${maximized ? 'bg-slate-600' : 'bg-slate-200'}`} aria-hidden />

          <ToolbarButton onClick={() => setMaximized((m) => !m)} dark={maximized}>
            {maximized ? '✕ Exit full view' : '⛶ Full view'}
          </ToolbarButton>
        </div>
      </div>

      {/* Viewer container with watermark overlay */}
      <div
        className={`pdf-viewer relative bg-slate-100 p-4 select-none ${
          maximized ? 'flex-1 overflow-auto' : 'max-h-[75vh] overflow-auto'
        }`}
        onContextMenu={(e) => e.preventDefault()}
        style={{ WebkitUserSelect: 'none' }}
      >
        <div ref={containerRef} className="mx-auto" />
        {watermark && <PdfWatermark email={watermark.email} viewedAt={watermark.viewedAt} />}
      </div>

      <div
        className={`border-t px-4 py-2 text-xs ${
          maximized
            ? 'border-slate-700 bg-slate-800 text-slate-400'
            : 'border-slate-200 text-slate-500'
        }`}
      >
        View-only. This document cannot be downloaded.
        {maximized && ' Press Escape to exit full view.'}
      </div>

      <style>{`@media print { .pdf-viewer { display: none !important; } }`}</style>
    </div>
  );
}

function ToolbarButton({
  onClick,
  disabled,
  dark,
  children,
  ...rest
}: {
  onClick: () => void;
  disabled?: boolean;
  dark?: boolean;
  children: React.ReactNode;
  'aria-label'?: string;
}) {
  const base =
    'rounded-md border px-2 py-1 text-xs disabled:opacity-40';
  const tone = dark
    ? 'border-slate-600 bg-slate-700 text-slate-100 hover:bg-slate-600'
    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50';
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${base} ${tone}`} {...rest}>
      {children}
    </button>
  );
}