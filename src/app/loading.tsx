import { StatusState } from "@/components/ui/StatusState";

export default function Loading() {
  return (
    <div className="py-6">
      <StatusState
        variant="loading"
        title="পৃষ্ঠা লোড হচ্ছে..."
        description="অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন, তথ্য প্রস্তুত করা হচ্ছে।"
      />
    </div>
  );
}
