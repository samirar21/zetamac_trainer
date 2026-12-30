import { CONTACT_EMAIL } from '../contact';

/** How to reach the person who runs the site. */
export function Contact() {
  return <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
}
