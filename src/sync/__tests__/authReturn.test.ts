import { describe, expect, it } from 'vitest';
import { authErrorFrom } from '../authReturn';

describe('authErrorFrom', () => {
  it('is null for ordinary URLs and successful returns', () => {
    expect(authErrorFrom('', '')).toBeNull();
    expect(authErrorFrom('#main', '?device=all')).toBeNull();
    expect(authErrorFrom('#access_token=abc&refresh_token=def&token_type=bearer', '')).toBeNull();
  });
  it('explains a cancelled Google sign-in and an expired email link', () => {
    expect(authErrorFrom('#error=access_denied&error_description=The+user+denied+your+request', '')).toMatch(/cancelled/);
    expect(authErrorFrom('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid', '')).toMatch(/expired/);
  });
  it('does not call other refusals a cancellation, and keeps the reason', () => {
    const m = authErrorFrom('#error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed', '')!;
    expect(m).not.toMatch(/cancelled/);
    expect(m).toContain('(Signups not allowed)');
  });
  it('reads the query string too', () => {
    expect(authErrorFrom('', '?error=server_error&error_code=unexpected_failure&error_description=Unable+to+exchange+external+code')).toContain('Unable to exchange external code');
  });
});
