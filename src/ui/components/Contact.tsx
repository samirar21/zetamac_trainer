import { CONTACT_EMAIL, ISSUES_URL } from '../contact';

/** How to reach the person who runs the site. */
export function Contact() {
  return CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : <a href={ISSUES_URL}>the project’s issue page</a>;
}
