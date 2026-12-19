import { useState } from 'react';
import { Fish } from 'lucide-react';

interface CreatureImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackColor?: string;
}

export function CreatureImage({
  src,
  alt,
  className = '',
  fallbackColor = '#12314f',
}: CreatureImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl ${className}`}
        style={{ backgroundColor: fallbackColor }}
        role="img"
        aria-label={alt}
      >
        <Fish className="w-1/2 h-1/2 text-sky-200/70" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
