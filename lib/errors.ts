// lib/errors.ts
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

export function toActionResult(error: unknown): ActionResult<never> {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : undefined;

  // Never leak raw DB / server messages to the client.
  if (code === 'FORBIDDEN') {
    return { ok: false, error: 'You do not have permission to do that.', code };
  }
  if (code === 'UNAUTHORIZED') {
    return { ok: false, error: 'You must be signed in.', code };
  }

  console.error('[action error]', error);
  return { ok: false, error: 'Something went wrong. Please try again.', code };
}