import { RouteLink } from '../components/RouteLink';

export function NotFoundPage() {
  return (
    <div className="message">
      <h1 className="h1">There’s no page at this address</h1>
      <p className="lead">The link may be old or mistyped.</p>
      <RouteLink to="play" className="btn btn-main">
        Go to the game
      </RouteLink>
    </div>
  );
}
