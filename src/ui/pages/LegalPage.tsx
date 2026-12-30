import { CONTACT_EMAIL } from '../contact';
import { Contact } from '../components/Contact';
import { RouteLink } from '../components/RouteLink';
import { Section } from '../kit/kit';

/**
 * Privacy policy and terms. Every statement here describes what the code does today: if you change what is
 * stored, who receives it, or how sign-in works, update this page and UPDATED in the same commit.
 */
const UPDATED = 'December 29, 2026';

export default function LegalPage({ doc }: { doc: 'privacy' | 'terms' }) {
  return doc === 'privacy' ? <Privacy /> : <Terms />;
}

function Privacy() {
  return (
    <div className="page legal">
      <header>
        <h1 className="h1">Privacy</h1>
        <p className="lead page-lead">This is the privacy policy of <span translate="no">twelvetens</span>, a free arithmetic practice site with no ads, no analytics and no tracking. This page lists what it stores and who can see it.</p>
        <p className="note quiet page-lead">Last updated {UPDATED}</p>
      </header>

      <Section id="p-guest" title="Playing without an account">
        <p>
          Your rounds stay in your browser. For each round the app saves the score, settings and time. For each problem it saves the numbers, how long you took, how many keys you pressed, any mistakes, and whether you
          used a keyboard or a phone. It also remembers your settings.
        </p>
        <p>None of this is sent anywhere unless you sign in. You can look at the leaderboard without an account.</p>
      </Section>

      <Section id="p-account" title="If you sign in">
        <p>Your email address and a copy of your rounds are stored in an online database, so you can use them on any device. There is no password to store.</p>
        <p>Other players can’t see your email. They can’t see your rounds either, unless you join the leaderboard, and then only what is listed below. The person who runs this site can access the database to keep it working and to answer your requests.</p>
      </Section>

      <Section id="p-leaderboard" title="If you join the leaderboard">
        <p>
          Joining is your choice, and signing in doesn’t do it for you. If you join, anyone can see your username, your best 2-minute Classic scores for the last 7 days and for all time, when you played them (the page shows the date), and whether it was on a keyboard or a phone.
        </p>
        <p>Classic rounds you synced before joining count too. Your email, your other rounds and your answers are never shown.</p>
        <p>
          For this the database keeps your username and a separate record of your Classic rounds: score, time played, and keyboard or phone. You can leave at any time on the <RouteLink to="leaderboard">leaderboard page</RouteLink>. That deletes the username and those records, and leaves your own rounds as they are. If your username had been taken off the public lists, the database still remembers that about your account. Anyone who copied the list before you left may still have what it showed.
        </p>
      </Section>

      <Section id="p-google" title="Signing in with Google">
        <p>
          Google shares your name, email address and profile picture, and they are stored with your account. The app uses only the email address, to recognize your account and show you which one you’re signed in to.
        </p>
        <p>The app never sees your Google password and can’t read your Gmail, contacts, files or anything else in your Google account. What Google shares is never sold or used for advertising.</p>
      </Section>

      <Section id="p-services" title="Services involved">
        <ul>
          <li>
            <b>Supabase</b> stores accounts, synced rounds and the leaderboard.
          </li>
          <li>
            <b>Vercel</b> hosts the site.
          </li>
          <li>
            <b>Brevo</b> sends sign-in emails, so it receives your address if you use the email link.
          </li>
          <li>
            <b>Google</b> confirms who you are, only if you choose Google sign-in.
          </li>
        </ul>
        <p>Like any service you connect to, they see technical details such as your IP address and browser type. They may process data outside your country. Apart from what you make public on the leaderboard, your information isn’t shared with anyone else, unless the law requires it.</p>
      </Section>

      <Section id="p-cookies" title="Cookies">
        <p>The app doesn’t set any. It uses your browser’s own storage to keep your rounds, your settings and your sign-in.</p>
      </Section>

      <Section id="p-control" title="Keeping and deleting your data">
        <p>
          On the <RouteLink to="data">Data page</RouteLink> you can download everything the app has saved, or clear it from your browser. Signing out also removes your rounds from that browser. Neither takes you off the leaderboard: leave it on its own page.
        </p>
        <p>
          Synced data is kept until you ask for it to be deleted. To delete your account and everything stored with it, contact <Contact />
          {CONTACT_EMAIL ? ' from the address you sign in with' : ''}.
        </p>
      </Section>

      <Section id="p-age" title="Age">
        <p>Accounts are for people aged 13 or over, or older where the law requires it. Anyone can practice without one.</p>
      </Section>

      <Section id="p-changes" title="Changes and questions">
        <p>If this policy changes, the new version appears here with a new date.</p>
        <p>
          Questions: <Contact />.
        </p>
      </Section>
    </div>
  );
}

function Terms() {
  return (
    <div className="page legal">
      <header>
        <h1 className="h1">Terms</h1>
        <p className="lead page-lead">Short terms for a free practice site. By using <span translate="no">twelvetens</span> you agree to them.</p>
        <p className="note quiet page-lead">Last updated {UPDATED}</p>
      </header>

      <Section id="t-what" title="What this is">
        <p>This site, <span translate="no">twelvetens</span>, is a free, independent tool for practicing arithmetic. It isn’t affiliated with or endorsed by Zetamac.</p>
      </Section>

      <Section id="t-account" title="Your account">
        <p>An account is optional. You need to be at least 13, or older where the law requires it, to create one. Keep the email or Google account you sign in with secure, because anyone who can use it can open your account here.</p>
      </Section>

      <Section id="t-use" title="Fair use">
        <p>Don’t try to reach other people’s data, break or overload the site, or use it for anything illegal. Accounts that do can be suspended or deleted.</p>
      </Section>

      <Section id="t-leaderboard" title="Leaderboard">
        <p>Choose a username that isn’t offensive and doesn’t impersonate anyone. Only post rounds you played yourself. Usernames that break this, and scores that look faked, can be removed.</p>
      </Section>

      <Section id="t-data" title="Your rounds">
        <p>
          Your rounds are yours. You can download them at any time, and the <RouteLink to="privacy">privacy policy</RouteLink> explains how they’re stored and deleted.
        </p>
      </Section>

      <Section id="t-warranty" title="No guarantees">
        <p>
          The site is provided as is. It can change, go offline or lose data, so download a backup from the <RouteLink to="data">Data page</RouteLink> if your history matters to you.
        </p>
        <p>As far as the law allows, the person who runs this site isn’t responsible for losses that come from using it.</p>
      </Section>

      <Section id="t-changes" title="Changes and questions">
        <p>If these terms change, the new version appears here with a new date. Using the site after that means you accept it.</p>
        <p>
          Questions: <Contact />.
        </p>
      </Section>
    </div>
  );
}
