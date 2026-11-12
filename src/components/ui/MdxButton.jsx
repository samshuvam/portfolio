import { useMemo } from 'react';

const segmenter =
  typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

function splitGraphemes(text) {
  const str = String(text ?? '');
  if (!str) return [];
  if (segmenter) {
    return Array.from(segmenter.segment(str), (s) => s.segment);
  }
  return Array.from(str);
}

export function MdxCharText({ text, children, className = '', stepMs = 12 }) {
  const raw = text ?? (typeof children === 'string' ? children : '');
  const chars = useMemo(() => splitGraphemes(raw), [raw]);

  if (!chars.length) {
    return <span className={className}>{children}</span>;
  }

  return (
    <span data-button-animate-chars="" className={className} aria-label={raw}>
      {chars.map((ch, i) => (
        <span
          key={i}
          aria-hidden="true"
          style={{ transitionDelay: `${(i * stepMs) / 1000}s` }}
        >
          {ch === ' ' ? '\u00A0' : ch}
        </span>
      ))}
    </span>
  );
}

export function MdxArrow({ className = '', size = 18 }) {
  return (
    <span className={`mdx-arrow-wrap ${className}`.trim()} aria-hidden="true">
      <svg
        className="mdx-arrow-svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M6 18L18 6M18 6H8.5M18 6V15.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className="mdx-arrow-clone"
          d="M6 18L18 6M18 6H8.5M18 6V15.5"
          transform="translate(-24 24)"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export default function MdxButton({
  as: Tag = 'button',
  label,
  children,
  arrow = false,
  className = 'btn',
  stepMs = 12,
  ...rest
}) {
  const textContent = label ?? (typeof children === 'string' ? children : null);
  return (
    <Tag
      data-btn-hover=""
      className={`mdx-hover-target ${className}`.trim()}
      {...rest}
    >
      {textContent ? <MdxCharText text={textContent} stepMs={stepMs} /> : children}
      {arrow && <MdxArrow />}
    </Tag>
  );
}
