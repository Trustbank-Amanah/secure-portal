// components/dashboard/summary-card.tsx
import Link from 'next/link';

interface Props {
  label: string;
  value: number;
  href: string;
  tone?: 'default' | 'accent';
}

export function SummaryCard({ label, value, href, tone = 'default' }: Props) {
  return (
    <Link
      href={href}
      className="block rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
    >
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p
        className={
          tone === 'accent'
            ? 'mt-2 text-3xl font-semibold text-slate-900'
            : 'mt-2 text-3xl font-semibold text-slate-900'
        }
      >
        {value}
      </p>
    </Link>
  );
}