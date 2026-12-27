import { Fragment, useRef, type CSSProperties, type ReactNode } from 'react';
import { useInk, useScene } from '../motion';

/** Splits text into words without changing a character of it. A multiplication such as 56 × 12 stays together. */
function split(text: string): string[] {
  return text.match(/\d+ × \d+\S*|\S+/g) ?? [];
}

/** Words that useInk can light one by one. */
export function Words({ text }: { text: string }) {
  return split(text).map((w, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span data-w className={w.includes(' ') ? 'nowrap' : undefined}>
        {w}
      </span>
    </Fragment>
  ));
}

/** A paragraph that inks in as it is read. */
export function InkText({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useInk(ref, false);
  return (
    <p ref={ref}>
      <Words text={text} />
    </p>
  );
}

/** Large text whose words rise into place from behind their own baseline, once. */
export function Rise({ id, text, reach }: { id: string; text: string; reach?: number }) {
  const [ref, scene] = useScene<HTMLSpanElement>(`rise:${id}`, reach);
  return (
    <span ref={ref} className={`rise is-${scene}`}>
      {split(text).map((w, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="rise-clip">
            <span style={{ '--i': i } as CSSProperties}>{w}</span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/** Wraps one demo; its children animate through the is-play class. */
export function Scene({ id, className = '', children }: { id: string; className?: string; children: (playing: boolean) => ReactNode }) {
  const [ref, scene] = useScene<HTMLDivElement>(id);
  return (
    <div ref={ref} className={`${className} is-${scene}`}>
      {children(scene === 'play')}
    </div>
  );
}
