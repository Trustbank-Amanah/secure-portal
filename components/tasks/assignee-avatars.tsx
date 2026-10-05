// components/tasks/assignee-avatars.tsx
interface Props {
  assignees: { id: string; name: string }[];
  max?: number;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AssigneeAvatars({ assignees, max = 3 }: Props) {
  const visible = assignees.slice(0, max);
  const extra = assignees.length - visible.length;

  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {visible.map((a) => (
          <span
            key={a.id}
            title={a.name}
            className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-slate-200 text-[10px] font-medium text-slate-700"
          >
            {initials(a.name)}
          </span>
        ))}
      </div>
      {extra > 0 && (
        <span className="ml-2 text-xs text-slate-500">+{extra}</span>
      )}
    </div>
  );
}