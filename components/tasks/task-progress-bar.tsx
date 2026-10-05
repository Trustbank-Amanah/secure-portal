// components/tasks/task-progress-bar.tsx
interface Props {
  value: number; // 0-100
  size?: 'sm' | 'md';
}

export function TaskProgressBar({ value, size = 'sm' }: Props) {
  const v = Math.max(0, Math.min(100, value));
  const h = size === 'md' ? 'h-2' : 'h-1.5';
  return (
    <div className={`w-full rounded-full bg-slate-100 ${h}`}>
      <div
        className={`${h} rounded-full bg-slate-900 transition-all`}
        style={{ width: `${v}%` }}
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  );
}