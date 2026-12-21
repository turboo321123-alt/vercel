import { useState } from "react";
import { Activity } from "lucide-react";

interface ClinicImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
  fallbackTitle?: string;
}

export default function ClinicImage({
  src,
  alt,
  className = "w-full h-full object-cover",
  loading = "lazy",
  fallbackTitle = "Harsha Clinic",
}: ClinicImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#102b35] via-[#0e4a4c] to-[#087f78] text-white/90 ${className}`}
      >
        <Activity className="w-8 h-8 opacity-75" strokeWidth={1.5} />
        <span className="text-sm font-medium tracking-wide">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
