// app/(portal)/admin/users/add-member-form.tsx
'use client';

import { useActionState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { addMemberAction } from './actions';
import type { ActionResult } from '@/lib/errors';
import type { AdminRoleOption } from '@/lib/admin/types';

interface Props {
  roles: AdminRoleOption[];
}

const initialState: ActionResult<void> = { ok: true, data: undefined };

export function AddMemberForm({ roles }: Props) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(addMemberAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900">Add a member</h2>
        <p className="mt-1 text-sm text-slate-500">
          Enter the email of a user who has already signed up. They will be
          added to the organization with the role you choose.
        </p>
      </div>

      <form ref={formRef} action={formAction} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="add-member-email"
              className="block text-sm font-medium text-slate-700"
            >
              Email
            </label>
            <input
              id="add-member-email"
              name="email"
              type="email"
              required
              placeholder="name@example.com"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
              disabled={isPending}
            />
          </div>

          <div>
            <label
              htmlFor="add-member-role"
              className="block text-sm font-medium text-slate-700"
            >
              Role
            </label>
            <select
              id="add-member-role"
              name="roleId"
              defaultValue={roles[0]?.id ?? ''}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
              disabled={isPending}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!state.ok && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isPending ? 'Adding…' : 'Add member'}
          </button>
        </div>
      </form>
    </section>
  );
}