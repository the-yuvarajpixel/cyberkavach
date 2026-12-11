import React from 'react';

interface CyberkavachLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom architectural faceted shield emblem for CYBERKAVACH ("Kavach" = Armor/Shield).
 * Uses pure dual-theme SVG fills so it stays razor-sharp at every size in Light and Dark themes.
 */
export const CyberkavachLogo: React.FC<CyberkavachLogoProps> = ({
  size = 26,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Outer beveled octagonal armor shield */}
      <path
        d="M16 2L27.2 6.2L28.8 16.4C28.8 22.7 23.4 27.6 16 30C8.6 27.6 3.2 22.7 3.2 16.4L4.8 6.2L16 2Z"
        className="fill-blue-700 dark:fill-[#42dcbe]"
      />

      {/* Right metallic depth facet */}
      <path
        d="M16 2L27.2 6.2L28.8 16.4C28.8 22.7 23.4 27.6 16 30V2Z"
        className="fill-blue-950/20 dark:fill-[#0c192b]/22"
      />

      {/* Upper crown bevel highlight */}
      <path
        d="M16 2L27.2 6.2L21.5 10.6H10.5L4.8 6.2L16 2Z"
        className="fill-white/22 dark:fill-white/25"
      />

      {/* Inner recessed protective core aperture */}
      <path
        d="M10.4 10.8H21.6L19.4 20.8L16 23.2L12.6 20.8L10.4 10.8Z"
        className="fill-slate-950/85 dark:fill-[#0c192b]"
      />

      {/* Inner precision guardian keystone accent */}
      <path
        d="M13.2 13.4H18.8L17.6 18.8L16 20L14.4 18.8L13.2 13.4Z"
        className="fill-blue-300 dark:fill-[#42dcbe]"
      />
    </svg>
  );
};
