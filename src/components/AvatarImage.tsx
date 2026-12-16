"use client";

import Image from "next/image";
import { useState } from "react";

const FALLBACK = "/me.jpg";

interface AvatarImageProps {
  src?: string | null;
}

export default function AvatarImage({ src }: AvatarImageProps) {
  const resolvedSrc = src && src.trim().length > 0 ? src : FALLBACK;
  const [imgSrc, setImgSrc] = useState<string>(resolvedSrc);
  const [failed, setFailed] = useState(false);

  function handleError() {
    if (imgSrc !== FALLBACK) {
      setImgSrc(FALLBACK);
    } else {
      setFailed(true);
    }
  }

  return (
    <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-border bg-elevated">
      {failed ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            aria-label="Kashish Singh avatar placeholder"
            className="select-none font-display text-5xl font-bold text-muted"
          >
            KS
          </span>
        </div>
      ) : (
        <Image
          src={imgSrc}
          alt="Kashish Singh"
          fill
          sizes="(max-width: 768px) 100vw, 280px"
          className="object-cover"
          priority
          onError={handleError}
        />
      )}
    </div>
  );
}
