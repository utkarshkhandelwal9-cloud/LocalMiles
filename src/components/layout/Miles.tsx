/**
 * Miles, the LocalMiles dog. His tail is the "l"; his back and legs are the "m".
 * `body` is his coat, `eye` should match whatever is behind him.
 * Below about 70px wide, use `small`: a bigger eye and no smile, so he stays clear.
 * Inside an element with the `miles-host` class he wags his tail and tilts his head on hover (see globals.css).
 */
export function Miles({
  body = "#1C1A3A",
  eye = "#FFFFFF",
  scarf = "#FF4F3A",
  small = false,
  className,
}: {
  body?: string;
  eye?: string;
  scarf?: string;
  small?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="30 0 215 192" className={`miles ${className ?? ""}`} aria-hidden="true" focusable="false">
      <path className="miles-tail" d="M54 116V46C54 22 84 20 84 42" fill="none" stroke={body} strokeWidth="25" strokeLinecap="round" />
      <path d="M41.5 190V80H146V108H167.500V190H141.500V146A12 12 0 0 0 117.500 146V190H91.500V146A12 12 0 0 0 67.500 146V190Z" fill={body} />
      <g className="miles-head">
      <path d="M136 116C134 88 136 66 142 48L140 12C140 6 146 4 150 8L169 27C174 26 178 26 183 27L194 12C198 7 204 9 204 15L205 42C210 50 216 54 226 57C236 60 239 68 236 77C233 88 222 93 208 93H196C188 93 182 97 178 104L168 122Z" fill={body} />
      <circle cx="191" cy="56" r={small ? 7.5 : 6} fill={eye} />
      {!small && <path d="M229 79C222 84 214 84 207 80" fill="none" stroke={eye} strokeWidth="3.5" strokeLinecap="round" />}
      </g>
      <g fill={scarf}>
        <path d="M133 100C122 92 112 94 106 102C116 102 124 106 130 112Z" />
        <path d="M134 106C124 106 118 114 118 124C124 117 132 115 138 115Z" />
        <path d="M130 92C132 88 137 88 140 91C152 102 166 106 180 104C185 104 187 110 183 114L166 151C164 156 158 156 155 151L130 110C127 104 127 98 130 92Z" />
      </g>
    </svg>
  );
}
