import React from 'react';

interface ClubCrestProps {
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  size?: 'sm' | 'md' | 'lg';
}

export const ClubCrest: React.FC<ClubCrestProps> = ({
  shortName,
  primaryColor,
  secondaryColor,
  size = 'md',
}) => {
  const dims =
    size === 'sm' ? 'w-6 h-6 text-[9px]' : size === 'lg' ? 'w-10 h-10 text-xs' : 'w-8 h-8 text-[10px]';

  // Determine legible monogram color based on background luminance
  const isLight = primaryColor.toUpperCase() === '#F8FAFC' || primaryColor.toUpperCase() === '#FDE100';
  const textColor = isLight ? '#0F172A' : '#FFFFFF';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dims}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 36 40" className="w-full h-full drop-shadow-sm">
        <path
          d="M18 2L4 7.5V19.5C4 28.8 10 35.6 18 38.5C26 35.6 32 28.8 32 19.5V7.5L18 2Z"
          fill={primaryColor}
          stroke={secondaryColor}
          strokeWidth="2.5"
        />
        <path
          d="M18 4.2L6.5 8.8V19.5C6.5 27.3 11.4 33.1 18 35.8V4.2Z"
          fill={secondaryColor}
          fillOpacity="0.16"
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-display font-bold tracking-tight"
        style={{ color: textColor, paddingBottom: '2px' }}
      >
        {shortName.slice(0, 3)}
      </span>
    </div>
  );
};
