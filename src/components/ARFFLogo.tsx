import { useState } from 'react';

const OFFICIAL_LOGO_WEBP = '/assets/branding/arff-transparent.webp';
const OFFICIAL_LOGO_PNG_FALLBACK = '/assets/branding/arff-transparent.png';

export const OFFICIAL_ARFF_LOGO_ALT = 'Logo ARFF – Pati Hagni Kapti Rahayu';

export function ARFFLogo({
  className = 'h-12',
  alt = OFFICIAL_ARFF_LOGO_ALT,
}: {
  className?: string;
  alt?: string;
}) {
  const [src, setSrc] = useState(OFFICIAL_LOGO_WEBP);

  return (
    <img
      src={src}
      alt={alt}
      onError={() => {
        if (src !== OFFICIAL_LOGO_PNG_FALLBACK) {
          setSrc(OFFICIAL_LOGO_PNG_FALLBACK);
        }
      }}
      draggable={false}
      className={`w-auto shrink-0 select-none object-contain ${className}`}
    />
  );
}
