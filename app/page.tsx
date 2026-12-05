"use client";

import { App } from "@/components/App";
import { createLiveSources } from "@/lib/data/live";

export default function Page() {
  return <App createSources={createLiveSources} />;
}
