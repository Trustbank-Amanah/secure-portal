// app/auth/callback/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error('[auth/callback] exchange failed', error);
    return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
  }

  // After the session is established, check for org membership.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
  }

  const { data: membership } = await supabase
    .from('organization_members')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!membership) {
    // Sign them out and show a clear message.
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=no_membership`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}