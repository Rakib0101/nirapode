"use client";

import { useState } from "react";

// Main photo plus up to two extra ones. Tapping a thumbnail shows it large.
export function ProductGallery({ urls, alt }: { urls: string[]; alt: string }) {
  const [active, setActive] = useState(0);

  if (urls.length === 0) {
    return <div className="w-full h-72 sm:h-96 bg-gradient-to-br from-brand to-brand-dark" />;
  }

  const current = urls[Math.min(active, urls.length - 1)];
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
      <img src={current} alt={alt} className="w-full h-72 sm:h-96 object-cover" />
      {urls.length > 1 && (
        <div className="flex gap-2 p-3 border-t border-border">
          {urls.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show photo ${i + 1}`}
              className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                i === active ? "border-brand" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
              <img src={url} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
