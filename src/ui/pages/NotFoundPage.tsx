import { ButtonLink } from '../kit/Button';

export function NotFoundPage() {
  return (
    <div className="message">
      <h1 className="h1">There’s no page at this address</h1>
      <p className="lead">The link may be old or mistyped.</p>
      <ButtonLink to="play" variant="primary">
        Go to the game
      </ButtonLink>
    </div>
  );
}
