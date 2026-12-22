"use client";

import { useEffect } from "react";
import { StatusState } from "@/components/ui/StatusState";

/**
 * After a new deployment, a tab opened before the deploy can fail to
 * load a route chunk that no longer exists (ChunkLoadError), which
 * surfaces here as a generic crash. Detect that case and reload once
 * to pick up the fresh build instead of stranding the visitor.
 */
export function isChunkLoadError(error: Error): boolean {
  return (
    error.name === "ChunkLoadError" ||
    /Loading chunk|Failed to load chunk|Importing a module script failed|error loading dynamically imported module/i.test(
      error.message
    )
  );
}

const RELOAD_GUARD_KEY = "rf-chunk-reload-at";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkError = isChunkLoadError(error);

  useEffect(() => {
    if (!chunkError) return;
    try {
      const last = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) ?? 0);
      if (Date.now() - last < 30_000) return; // avoid reload loops
      window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // Storage unavailable: still reload once below.
    }
    window.location.reload();
  }, [chunkError]);

  return (
    <div className="py-6">
      <StatusState
        variant="error"
        title="দুঃখিত, অপ্রত্যাশিত একটি সমস্যা হয়েছে"
        description={
          chunkError
            ? "সাইটের নতুন সংস্করণ এসেছে। পৃষ্ঠাটি আবার লোড হচ্ছে — না হলে নিচের বোতামে চাপ দিন।"
            : "পৃষ্ঠাটি এই মুহূর্তে প্রদর্শন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।"
        }
        actionLabel="আবার চেষ্টা করুন"
        onAction={chunkError ? () => window.location.reload() : reset}
      />
    </div>
  );
}
