"use client";

import { StatusState } from "@/components/ui/StatusState";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-6">
      <StatusState
        variant="error"
        title="দুঃখিত, অপ্রত্যাশিত একটি সমস্যা হয়েছে"
        description="পৃষ্ঠাটি এই মুহূর্তে প্রদর্শন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।"
        actionLabel="আবার চেষ্টা করুন"
        onAction={reset}
      />
    </div>
  );
}
