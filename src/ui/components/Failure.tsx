import { Button } from '../kit/Button';
import { Component, type ReactNode } from 'react';

/** Plain "it didn't work" page with the one thing to do next. */
export function Failure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="message" role="alert">
      <h1 className="h1">{title}</h1>
      <p className="lead">{children}</p>
      <Button variant="primary" onClick={() => location.reload()}>
        Reload page
      </Button>
    </div>
  );
}

export class FailureBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <Failure title="This page didn’t load">Your saved rounds are not affected. Check your connection, then reload.</Failure>;
  }
}
