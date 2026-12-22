import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AnnouncementBoard,
  DashboardSidebar,
  DashboardSubNav,
  ReportExportCard,
  SevenDayChart,
  StatCard,
} from "@/components/dashboard/Dashboard";
import { shapeSevenDayCheckins } from "@/lib/dashboard-chart";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
}));

afterEach(cleanup);

describe("HTML-exact dashboard components", () => {
  it("sub-nav pill row renders icon pills with the first active", () => {
    const { container } = render(
      <DashboardSubNav
        ariaLabel="ড্যাশবোর্ড বিভাগ"
        items={[
          { href: "#overview", icon: "dashboard", label: "ড্যাশবোর্ড" },
          { href: "#qr", icon: "qr_code_2", label: "QR ও প্রিন্ট" },
        ]}
      />
    );
    expect(screen.getByRole("link", { name: /ড্যাশবোর্ড/ })).toHaveClass("bg-emerald-deep");
    expect(container.querySelectorAll(".material-symbols-outlined")).toHaveLength(2);
  });

  it("sidebar shows role and icon nav items", () => {
    render(
      <DashboardSidebar
        eyebrow="প্ল্যাটফর্ম প্রশাসন"
        title="কেন্দ্রীয় তদারকি প্যানেল"
        role="ROLE: SUPER_ADMIN"
        ariaLabel="Super Admin বিভাগ"
        items={[{ href: "#pending", icon: "verified", label: "মসজিদ ভেরিফিকেশন" }]}
      />
    );
    expect(screen.getByText("ROLE: SUPER_ADMIN")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /মসজিদ ভেরিফিকেশন/ })).toBeInTheDocument();
  });

  it("stat card shows Material icon, value and honest note", () => {
    const { container } = render(
      <StatCard
        icon="fact_check"
        label="আজকের চেক-ইন"
        value="১২"
        note="স্ব-প্রতিবেদিত, যাচাইকৃত হাজিরা নয়"
      />
    );
    expect(container.querySelector(".material-symbols-outlined")).toHaveTextContent("fact_check");
    expect(screen.getByText("১২")).toBeInTheDocument();
    expect(screen.getByText(/স্ব-প্রতিবেদিত/)).toBeInTheDocument();
  });

  it("7-day chart labels both series and suppresses small counts as <৫", () => {
    const points = shapeSevenDayCheckins(
      [
        ...Array.from({ length: 3 }, () => ({
          prayer_date: "2026-12-22",
          verification_type: "self_reported",
        })),
        ...Array.from({ length: 8 }, () => ({
          prayer_date: "2026-12-22",
          verification_type: "verified_mosque",
        })),
      ],
      "2026-12-22"
    );
    render(<SevenDayChart points={points} />);
    expect(screen.getByText("মসজিদ-যাচাইকৃত উপস্থিতি")).toBeInTheDocument();
    expect(screen.getByText("স্ব-প্রতিবেদিত চেক-ইন")).toBeInTheDocument();
    expect(screen.getAllByText("<৫").length).toBeGreaterThan(0);
    expect(screen.getByText(/দুটি হিসাব আলাদা/)).toBeInTheDocument();
  });

  it("announcement board shows campaign and honest empty state", () => {
    const { rerender } = render(<AnnouncementBoard campaign={null} />);
    expect(screen.getByText(/এখনো কোনো ঘোষণা নেই/)).toBeInTheDocument();
    rerender(
      <AnnouncementBoard
        campaign={{
          id: "1",
          title: "৪০ দিনের ক্যাম্পেইন",
          announcement: "ফজরে আসুন, ইনশাআল্লাহ।",
          start_date: "2026-12-22",
          end_date: "2027-01-30",
          is_active: true,
          scheduled_at: null,
        }}
      />
    );
    expect(screen.getByText("৪০ দিনের ক্যাম্পেইন")).toBeInTheDocument();
    expect(screen.getByText(/প্রকাশিত/)).toBeInTheDocument();
  });

  it("report export card links the real CSV and states the privacy rule", () => {
    render(<ReportExportCard csvHref="/admin/report.csv" />);
    expect(screen.getByRole("link", { name: /Excel\/CSV/ })).toHaveAttribute(
      "href",
      "/admin/report.csv"
    );
    expect(screen.getByText(/শিশুর তথ্য থাকে না/)).toBeInTheDocument();
  });
});
