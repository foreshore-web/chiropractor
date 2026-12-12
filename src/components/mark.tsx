const figure =
  "M223 221C300 186 365 178 430 150C492 128 524 104 562 55C540 112 500 182 440 240C350 335 262 444 103 534C165 470 238 400 290 335C322 294 344 262 356 224C354 211 345 208 330 209C298 209 262 215 223 224Z";

/** The clinic's logo, redrawn as vector from its 600px JPEG. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="30 46 540 506" aria-hidden="true">
      <path className="mark-leg" d="M37 176 229 368 186 414 96 323V516L37 546Z" />
      <path className="mark-figure" d="M447 233V545L384 521V300Z" />
      <circle className="mark-figure" cx="387" cy="114" r="32" />
      <path className="mark-figure" d={figure} />
    </svg>
  );
}

/** The reaching figure alone, for large artwork. */
export function Figure({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="100 50 466 488" aria-hidden="true">
      <circle cx="387" cy="114" r="32" />
      <path d={figure} />
    </svg>
  );
}
