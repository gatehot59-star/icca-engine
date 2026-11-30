// Logo de ICCA Engine: un sello con el intervalo de confianza adentro (extremos, línea y el punto medido).
// Seal lleva el texto circular que gira despacio.
import { useReducedMotion } from "framer-motion";

export function Mark({ size = 36, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} role="img" aria-label="ICCA Engine">
      <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="1.5 2.5" opacity="0.7" />
      <path d="M10 17v14M38 17v14M10 24h28" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" />
      <circle cx="29.5" cy="24" r="4.4" fill="var(--color-verdict-fail)" />
      <circle cx="29.5" cy="24" r="1.6" fill="var(--color-background)" />
    </svg>
  );
}

export function Seal({ size = 180, text = "ICCA ENGINE · AUDITORÍA INDEPENDIENTE DE IA · " }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative inline-flex items-center justify-center text-primary" style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 200 200"
        width={size}
        height={size}
        className="absolute inset-0"
        style={reduce ? undefined : { animation: "icca-spin 40s linear infinite" }}
        aria-hidden="true"
      >
        <defs>
          <path id="icca-ring" d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0" />
        </defs>
        <text fill="currentColor" fontFamily="IBM Plex Mono, monospace" fontSize="13" letterSpacing="3.4">
          <textPath href="#icca-ring">{text.repeat(2)}</textPath>
        </text>
      </svg>
      <Mark size={size * 0.46} />
    </div>
  );
}
