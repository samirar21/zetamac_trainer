/**
 * Public contact address on the Privacy and Terms pages. Set VITE_CONTACT_EMAIL in Vercel (or .env.local);
 * it is read at build time, so the address stays out of this public repository. Empty = point people to the
 * project's issue page instead.
 */
export const CONTACT_EMAIL: string = (import.meta.env.VITE_CONTACT_EMAIL ?? '').trim();
export const ISSUES_URL = 'https://github.com/samirar21/zetamac_trainer/issues';
