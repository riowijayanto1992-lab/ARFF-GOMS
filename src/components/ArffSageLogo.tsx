import { useState } from 'react';

const HORIZONTAL_LIGHT_WEBP = '/assets/branding/arff-sage/arff-sage-horizontal-light.webp';
const HORIZONTAL_LIGHT_PNG = '/assets/branding/arff-sage/arff-sage-horizontal-light.png';
const HORIZONTAL_DARK_WEBP = '/assets/branding/arff-sage/arff-sage-horizontal-dark.webp';
const HORIZONTAL_DARK_PNG = '/assets/branding/arff-sage/arff-sage-horizontal-dark.png';

export const ARFF_SAGE_LOGO_ALT = 'ARFF SAGE — Standards • Analysis • Guidance • Expertise';

export type ArffSageLogoVariant = 'light' | 'dark' | 'header-plate';

/**
 * Renders the approved INC-01 final ARFF SAGE logo asset.
 * - Intentionally does NOT embed or attach the descriptor
 *   "AI-Powered Knowledge & Document Intelligence Platform".
 * - Keeps the official ARFF corps crest separate (via ARFFLogo.tsx).
 */
export function ArffSageLogo({
  variant = 'light',
  className = 'h-12',
  plateClassName = '',
  alt = ARFF_SAGE_LOGO_ALT,
  eager = false,
}: {
  variant?: ArffSageLogoVariant;
  className?: string;
  plateClassName?: string;
  alt?: string;
  eager?: boolean;
}) {
  const isDarkVariant = variant === 'dark';
  const primarySrc = isDarkVariant ? HORIZONTAL_DARK_WEBP : HORIZONTAL_LIGHT_WEBP;
  const fallbackSrc = isDarkVariant ? HORIZONTAL_DARK_PNG : HORIZONTAL_LIGHT_PNG;

  const [src, setSrc] = useState(primarySrc);

  const img = (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      onError={() => {
        if (src !== fallbackSrc) {
          setSrc(fallbackSrc);
        }
      }}
      className={`w-auto shrink-0 select-none object-contain ${className}`}
    />
  );

  if (variant === 'header-plate') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white shadow-sm ${plateClassName}`}
      >
        {img}
      </span>
    );
  }

  return img;
}
