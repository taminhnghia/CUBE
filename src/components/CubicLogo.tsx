interface CubicLogoProps {
  compact?: boolean;
  lightText?: boolean;
}

export function CubicLogo({ compact = false, lightText = true }: CubicLogoProps) {
  return (
    <span className="inline-flex items-center gap-3 shrink-0 select-none group">
      {/* Isometric wireframe cube with signature Safety Orange vertical core */}
      <svg
        width={compact ? 26 : 32}
        height={compact ? 26 : 32}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-300 group-hover:rotate-[15deg]"
        aria-hidden="true"
      >
        <polygon
          points="18,2 32,10 32,26 18,34 4,26 4,10"
          stroke={lightText ? '#F7F4EE' : '#111215'}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polyline
          points="4,10 18,18 32,10"
          stroke={lightText ? '#9CA3AF' : '#6B7280'}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <line
          x1="18"
          y1="2"
          x2="18"
          y2="18"
          stroke={lightText ? '#9CA3AF' : '#6B7280'}
          strokeWidth="1.5"
        />
        {/* Signature burnished ember accent spine */}
        <line x1="18" y1="18" x2="18" y2="34" stroke="#D4551A" strokeWidth="3" strokeLinecap="round" />
        <circle cx="18" cy="18" r="2.2" fill="#D4551A" />
      </svg>

      <span className="flex flex-col leading-none text-left">
        <span
          className={`font-sans font-bold tracking-[0.28em] ${
            compact ? 'text-[14px]' : 'text-[16px]'
          } ${lightText ? 'text-[#FAF8F4]' : 'text-[#0E1116]'}`}
        >
          CUBIC
        </span>
        {!compact && (
          <span
            className={`font-mono text-[8.5px] tracking-[0.22em] mt-1 ${
              lightText ? 'text-[#9CA3AF]' : 'text-[#4A5260]'
            }`}
          >
            ARCHITECTURE &amp; INTERIOR
          </span>
        )}
      </span>
    </span>
  );
}
