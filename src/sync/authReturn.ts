/**
 * When sign-in fails or is cancelled, Supabase sends the browser back with the reason in the URL
 * (`#error=…&error_code=…&error_description=…`, sometimes as a query string). Turn it into one plain
 * sentence with a next step, or null when the URL carries no error.
 */
export function authErrorFrom(hash: string, search: string): string | null {
  const h = new URLSearchParams(hash.replace(/^#/, ''));
  const p = h.has('error') || h.has('error_code') ? h : new URLSearchParams(search);
  const error = p.get('error');
  const code = p.get('error_code');
  if (!error && !code) return null;
  if (code === 'otp_expired') return 'That sign-in link has expired or was already used. Send yourself a new one.';
  // Cancelling at Google comes back as a bare access_denied; Supabase's own refusals also carry an error_code.
  if (error === 'access_denied' && !code) return 'Google sign-in was cancelled. Try again, or use the email link.';
  const why = p.get('error_description')?.trim().replace(/\.$/, '');
  return `Sign-in didn’t finish${why ? ` (${why})` : ''}. Try again, or use the email link.`;
}

/** Where a sign-in started from this address comes back to. Only ever one of these two pages, whatever the address says. */
export function returnPath(search: string): '/leaderboard' | '/data' {
  return new URLSearchParams(search).get('next') === 'leaderboard' ? '/leaderboard' : '/data';
}
