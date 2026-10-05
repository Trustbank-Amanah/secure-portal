// components/files/pdf-watermark.tsx
'use client';

interface Props {
  email: string;
  viewedAt: string; // ISO
}

export function PdfWatermark({ email, viewedAt }: Props) {
  const dt = new Date(viewedAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(
    dt.getHours(),
  )}:${pad(dt.getMinutes())}`;
  const text = `${email} — ${stamp}`;
  const cells = Array.from({ length: 9 });

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10 grid grid-cols-3 grid-rows-3 overflow-hidden select-none"
      style={{ WebkitUserSelect: 'none' }}
    >
      {cells.map((_, i) => (
        <div key={i} className="flex items-center justify-center">
          <span
            className="whitespace-nowrap text-slate-900"
            style={{
              transform: 'rotate(-30deg)',
              opacity: 0.07,
              fontSize: '14px',
              fontWeight: 500,
              letterSpacing: '0.05em',
            }}
          >
            {text}
          </span>
        </div>
      ))}
    </div>
  );
}