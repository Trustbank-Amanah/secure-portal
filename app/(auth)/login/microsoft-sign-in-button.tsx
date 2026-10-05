// app/(auth)/login/microsoft-sign-in-button.tsx
'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export function MicrosoftSignInButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'azure',
        options: {
          scopes: 'email openid profile',
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        console.error('[azure-signin] failed', error);
        setError('Could not start Microsoft sign-in. Please try again.');
        setLoading(false);
      }
      // On success, the browser is redirected by Supabase — no further action.
    } catch (err) {
      console.error('[azure-signin] unexpected', err);
      setError('Could not start Microsoft sign-in. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className="flex w-full items-center justify-center gap-3 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 23 23"
          className="h-4 w-4"
          aria-hidden
        >
          <path fill="#f3f3f3" d="M0 0h11v11H0z" />
          <path fill="#f35325" d="M1 1h9v9H1z" />
          <path fill="#81bc06" d="M12 0h11v11H12z" />
          <path fill="#05a6f0" d="M1 12h9v11H1z" />
          <path fill="#ffba08" d="M12 12h11v11H12z" />
        </svg>
        {loading ? 'Redirecting…' : 'Sign in with Microsoft'}
      </button>
      {error && (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}