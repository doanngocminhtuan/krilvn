import { useMemo } from 'react';
import { getDepthZone } from '../types';

interface OceanBackdropProps {
  currentDepth: number;
}

export function OceanBackdrop({ currentDepth }: OceanBackdropProps) {
  const zone = getDepthZone(currentDepth);
  const progress = Math.min(1, Math.max(0, currentDepth / 7000));

  const bubbles = useMemo(
    () => [
      { left: '6%', size: 6, duration: 15, delay: 0, drift: 14, opacity: 0.22 },
      { left: '14%', size: 10, duration: 19, delay: 3, drift: -16, opacity: 0.16 },
      { left: '24%', size: 5, duration: 13, delay: 6, drift: 10, opacity: 0.24 },
      { left: '38%', size: 7, duration: 17, delay: 2, drift: -12, opacity: 0.14 },
      { left: '52%', size: 4, duration: 14, delay: 8, drift: 15, opacity: 0.2 },
      { left: '64%', size: 9, duration: 21, delay: 4, drift: -18, opacity: 0.14 },
      { left: '76%', size: 6, duration: 16, delay: 1, drift: 12, opacity: 0.22 },
      { left: '88%', size: 11, duration: 22, delay: 5, drift: -14, opacity: 0.15 },
      { left: '94%', size: 5, duration: 14, delay: 9, drift: 8, opacity: 0.2 },
    ],
    []
  );

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none transition-colors duration-1000"
      style={{
        background: `linear-gradient(180deg, ${zone.bgTop} 0%, ${zone.bgBottom} 68%, #040b14 100%)`,
      }}
      aria-hidden="true"
    >
      {/* Subtle sunbeams fading as you dive deeper */}
      <div
        className="absolute inset-0 ocean-caustics transition-opacity duration-1000"
        style={{ opacity: Math.max(0.18, 1 - progress * 0.85) }}
      />

      {/* Crisp geometric surface grid lines reminiscent of krillion.io sonar chart */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(186,230,253,1) 1px, transparent 1px), linear-gradient(to bottom, rgba(186,230,253,1) 1px, transparent 1px)',
          backgroundSize: '88px 88px',
        }}
      />

      {/* Subtle corner marks for editorial deep-sea aesthetic */}
      <svg
        className="absolute top-0 left-0 right-0 w-full h-44 transition-opacity duration-1000"
        viewBox="0 0 1440 180"
        preserveAspectRatio="none"
        style={{ opacity: Math.max(0.08, 0.32 - progress * 0.24) }}
      >
        <path
          d="M0,24 Q180,6 360,28 T720,22 T1080,30 T1440,18 L1440,0 L0,0 Z"
          fill="rgba(125,211,252,0.16)"
        />
        <polygon points="220,0 320,0 440,180 180,180" fill="rgba(125,211,252,0.06)" />
        <polygon points="640,0 780,0 920,180 560,180" fill="rgba(125,211,252,0.07)" />
        <polygon points="1040,0 1160,0 1240,180 960,180" fill="rgba(125,211,252,0.05)" />
      </svg>

      {/* Ambient deep-sea plankton bubbles */}
      {bubbles.map((b, idx) => (
        <span
          key={idx}
          className="absolute bottom-0 rounded-full border border-sky-200/35 bg-sky-100/10 bubble-rise"
          style={
            {
              left: b.left,
              width: `${b.size}px`,
              height: `${b.size}px`,
              '--bubble-duration': `${b.duration}s`,
              '--bubble-delay': `${b.delay}s`,
              '--bubble-drift': `${b.drift}px`,
              '--bubble-opacity': `${b.opacity}`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
