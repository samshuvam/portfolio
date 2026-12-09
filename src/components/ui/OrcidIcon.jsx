// ORCID "iD" mark, sized like the Phosphor icons it sits next to.
export default function OrcidIcon({ size = 20, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" {...rest}>
      <path d="M128 16a112 112 0 1 0 0 224 112 112 0 0 0 0-224Zm0 16a96 96 0 1 1 0 192 96 96 0 0 1 0-192Z" />
      <circle cx="86" cy="76" r="11" />
      <rect x="77" y="100" width="18" height="88" rx="3" />
      <path d="M113 100h34c27 0 46 19 46 44s-19 44-46 44h-34Zm18 16v56h15c17 0 29-12 29-28s-12-28-29-28Z" />
    </svg>
  );
}
