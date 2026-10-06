// components/dashboard/summary-card.tsx
import Link from 'next/link';

interface Props {
  label: string;
  value: number;
  href: string;
  tone?: 'indigo' | 'amber' | 'emerald' | 'rose';
}

const TONES = {
  indigo: {
    border: 'border-indigo-200',
    bg: 'bg-gradient-to-br from-indigo-50 to-white',
    value: 'text-indigo-900',
    label: 'text-indigo-600',
  },
  amber: {
    border: 'border-amber-200',
    bg: 'bg-gradient-to-br from-amber-50 to-white',
    value: 'text-amber-900',
    label: 'text-amber-600',
  },
  emerald: {
    border: 'border-emerald-200',
    bg: 'bg-gradient-to-br from-emerald-50 to-white',
    value: 'text-emerald-900',
    label: 'text-emerald-600',
  },
  rose: {
    border: 'border-rose-200',
    bg: 'bg-gradient-to-br from-rose-50 to-white',
    value: 'text-rose-900',
    label: 'text-rose-600',
  },
};

export function SummaryCard({ label, value, href, tone = 'indigo' }: Props) {
  const t = TONES[tone];

  return (
    <Link
      href={href}
      className={`block rounded-lg border ${t.border} ${t.bg} p-5 hover:shadow-md transition-shadow`}
    >
      <p className={`text-xs font-medium uppercase tracking-wide ${t.label}`}>
        {label}
      </p>
      <p className={`mt-2 text-3xl font-semibold ${t.value}`}>{value}</p>
    </Link>
  );
}