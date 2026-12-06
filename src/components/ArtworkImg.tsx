import { useState } from 'react';
import { Music2 } from 'lucide-react';

interface ArtworkImgProps {
  src?: string;
  alt: string;
  className?: string;
  iconClassName?: string;
  loading?: 'lazy' | 'eager';
}

export function ArtworkImg({
  src,
  alt,
  className = 'w-full h-full object-cover',
  iconClassName = 'w-6 h-6 text-white/35',
  loading = 'lazy',
}: ArtworkImgProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[var(--accent-primary)]/20 via-white/5 to-[var(--accent-secondary)]/20">
        <Music2 className={iconClassName} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}
