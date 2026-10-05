// app/(auth)/login/page.tsx
import { Suspense } from 'react';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginForm } from './login-form';
import { MicrosoftSignInButton } from './microsoft-sign-in-button';

export const metadata = { title: 'Sign in · Boardview' };

async function LoginRedirectIfAuthed() {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');
  return null;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  const errorMessage =
    error === 'no_membership'
      ? 'Your account is not yet active. Contact an administrator to be added.'
      : error === 'oauth_failed'
        ? 'Sign-in failed. Please try again or use your password.'
        : null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <Image
          src="/wa_logo.png"
          alt="Boardview"
          width={40}
          height={40}
          priority
          className="h-10 w-10 object-contain"
        />
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Boardview</h1>
          <p className="text-sm text-slate-500">Sign in to your account</p>
        </div>
      </div>

      {errorMessage && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {errorMessage}
        </div>
      )}

      <Suspense fallback={null}>
        <LoginRedirectIfAuthed />
      </Suspense>

      <div className="space-y-4">
        <MicrosoftSignInButton />

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-2 text-slate-400">
              or sign in with password
            </span>
          </div>
        </div>

        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}