// components/files/file-icon.tsx
interface Props {
  mime: string;
  size?: 'sm' | 'md' | 'lg';
}

const MIME_LABELS: { match: (m: string) => boolean; label: string; color: string }[] = [
  { match: (m) => m === 'application/pdf', label: 'PDF', color: 'bg-red-50 text-red-700' },
  { match: (m) => m.includes('word'), label: 'DOC', color: 'bg-blue-50 text-blue-700' },
  { match: (m) => m.includes('sheet') || m.includes('excel'), label: 'XLS', color: 'bg-green-50 text-green-700' },
  { match: (m) => m.includes('presentation') || m.includes('powerpoint'), label: 'PPT', color: 'bg-orange-50 text-orange-700' },
  { match: (m) => m.startsWith('image/'), label: 'IMG', color: 'bg-purple-50 text-purple-700' },
];

export function FileIcon({ mime, size = 'md' }: Props) {
  const entry = MIME_LABELS.find((e) => e.match(mime)) ?? {
    label: 'FILE',
    color: 'bg-slate-100 text-slate-700',
  };

  const dims = size === 'sm' ? 'h-8 w-8 text-[10px]' : size === 'lg' ? 'h-12 w-12 text-xs' : 'h-9 w-9 text-[10px]';

  return (
    <span
      className={`flex ${dims} shrink-0 items-center justify-center rounded-md font-semibold tracking-wide ${entry.color}`}
    >
      {entry.label}
    </span>
  );
}