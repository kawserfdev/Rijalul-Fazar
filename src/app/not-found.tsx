import { StatusState } from "@/components/ui/StatusState";

export default function NotFound() {
  return (
    <div className="py-6">
      <StatusState
        variant="empty"
        title="পৃষ্ঠাটি খুঁজে পাওয়া যায়নি (৪০৪)"
        description="আপনি যে ঠিকানাটি খুঁজছেন তা এই মুহূর্তে বিদ্যমান নেই। মূল পৃষ্ঠায় ফিরে যান।"
        actionLabel="হোম পৃষ্ঠায় ফিরে যান"
        actionHref="/"
      />
    </div>
  );
}
