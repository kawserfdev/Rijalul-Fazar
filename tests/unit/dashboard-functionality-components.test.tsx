import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/mosque-admin/actions", () => ({
  recordVerifiedAttendanceAction: vi.fn(async () => undefined),
}));

import { VerifiedCheckinPanel } from "@/components/dashboard/VerifiedCheckinPanel";
import { CampaignCalendarView, NoticeBanner } from "@/components/dashboard/Dashboard";

afterEach(cleanup);

describe("VerifiedCheckinPanel", () => {
  it("labels QR scan as not verified and offers manual code entry", () => {
    render(
      <VerifiedCheckinPanel
        mosqueId="11111111-1111-4111-8111-111111111111"
        mosqueSlug="dhaka-mohammadpur-1"
        mosqueNameBn="টেস্ট মসজিদ"
        todayIso="2026-12-22"
        existing={null}
        available
      />
    );
    expect(screen.getByText(/QR স্ক্যান একাই যাচাইকৃত হাজিরা নয়/)).toBeInTheDocument();
    expect(screen.getByText(/শিশুদের কোনো ব্যক্তিগত তথ্য নেওয়া হয় না/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText("dhaka-mohammadpur-1")).toBeInTheDocument();
    expect(screen.getByText(/যাচাইকৃত হাজিরা নিশ্চিত করুন/)).toBeInTheDocument();
  });

  it("falls back to manual entry when BarcodeDetector is unsupported", async () => {
    render(
      <VerifiedCheckinPanel
        mosqueId="11111111-1111-4111-8111-111111111111"
        mosqueSlug="dhaka-mohammadpur-1"
        mosqueNameBn="টেস্ট মসজিদ"
        todayIso="2026-12-22"
        existing={null}
        available
      />
    );
    fireEvent.click(screen.getByText(/ক্যামেরা দিয়ে QR স্ক্যান করুন/));
    await waitFor(() => expect(screen.getByText(/ক্যামেরা স্ক্যান সমর্থিত নয়/)).toBeInTheDocument());
  });

  it("shows the honest migration notice before the table exists", () => {
    render(
      <VerifiedCheckinPanel
        mosqueId="11111111-1111-4111-8111-111111111111"
        mosqueSlug="dhaka-mohammadpur-1"
        mosqueNameBn="টেস্ট মসজিদ"
        todayIso="2026-12-22"
        existing={null}
        available={false}
      />
    );
    expect(screen.getByText(/migration এখনো চালানো হয়নি/)).toBeInTheDocument();
  });
});

describe("CampaignCalendarView and NoticeBanner", () => {
  it("renders 40 campaign days and marks today", () => {
    render(
      <CampaignCalendarView
        campaign={{
          id: "1",
          title: "৪০ দিনের ক্যাম্পেইন",
          announcement: null,
          start_date: "2026-12-22",
          end_date: "2027-01-30",
          is_active: true,
          scheduled_at: null,
        }}
        todayIso="2026-12-22"
      />
    );
    expect(screen.getByText(/মোট ৪০ দিন/)).toBeInTheDocument();
    expect(screen.getByText(/আজ ১তম দিন/)).toBeInTheDocument();
    expect(screen.getAllByText(/^দিন /)).toHaveLength(40);
  });

  it("shows an honest empty state without campaign dates", () => {
    render(<CampaignCalendarView campaign={null} todayIso="2026-12-22" />);
    expect(screen.getByText(/তারিখ এখনো নির্ধারিত নয়/)).toBeInTheDocument();
  });

  it("renders known notices and nothing for unknown codes", () => {
    const { rerender } = render(<NoticeBanner code="migration-pending" />);
    expect(screen.getByText(/migration এখনো চালানো হয়নি/)).toBeInTheDocument();
    rerender(<NoticeBanner code="bogus" />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});
