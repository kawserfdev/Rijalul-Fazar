export function DemoModeNote() {
  return (
    <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-[1.7] text-amber-950">
      <strong>ডেমো মোড:</strong> এখনো ডাটাবেজ (Supabase) যুক্ত হয়নি। এখানে দেওয়া তথ্য শুধু এই সার্ভারের
      মেমোরিতে সাময়িকভাবে থাকবে এবং সার্ভার রিস্টার্ট হলে মুছে যাবে। দেখানো সংখ্যা বাস্তব অংশগ্রহণের হিসাব
      নয়।
    </p>
  );
}
