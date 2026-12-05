"use client";

import { useEffect, useState } from "react";

/** False during SSR/prerender and the first client render. */
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
