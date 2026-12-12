"use client";

import { type ReactNode, useEffect, useState } from "react";

type Props = { address: string; mapUrl: string; className?: string; children: ReactNode };

/**
 * Opens the address in the visitor's maps app: the app they chose on Android, Apple Maps on
 * Apple devices, and the link set in the admin (Google Maps) everywhere else.
 */
export function MapLink({ address, mapUrl, className, children }: Props) {
  const [href, setHref] = useState(mapUrl);
  useEffect(() => {
    const query = encodeURIComponent(address);
    if (/Android/i.test(navigator.userAgent)) setHref(`geo:0,0?q=${query}`);
    else if (/iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent))
      setHref(`https://maps.apple.com/?q=${query}`);
    else setHref(mapUrl);
  }, [address, mapUrl]);
  return (
    <a href={href} rel="noreferrer" className={className}>
      {children}
    </a>
  );
}
