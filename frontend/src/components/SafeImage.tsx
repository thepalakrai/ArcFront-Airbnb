"use client";

import { ImageOff } from "lucide-react";
import { useEffect, useState, type ImgHTMLAttributes } from "react";

/**
 * Drop-in `<img>` that shows a neutral placeholder instead of the browser's broken-image icon when the
 * photo fails to load (dead URL, offline, host blocked). Resets when `src` changes.
 */
export default function SafeImage({ alt = "", className = "", onError, ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [rest.src]);

  if (bad || !rest.src) {
    return (
      <div role="img" aria-label={alt || "Photo unavailable"}
        className={`${className} flex items-center justify-center bg-wash text-ink-soft`}
        onClick={rest.onClick as unknown as React.MouseEventHandler<HTMLDivElement>}>
        <ImageOff size={22} aria-hidden="true" />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={alt} className={className} onError={(e) => { setBad(true); onError?.(e); }} {...rest} />;
}
