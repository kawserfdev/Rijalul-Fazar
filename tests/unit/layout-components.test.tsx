import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AppFooter } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { SafeNoticeBanner } from "@/components/ui/SafeNoticeBanner";

afterEach(cleanup);

describe("Bangla-first layout and child safety components", () => {
  it("renders SafeNoticeBanner with guardian attendance, early sleep, and zero child PII guidance", () => {
    render(<SafeNoticeBanner />);

    expect(
      screen.getByRole("heading", { name: "অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা" })
    ).toBeInTheDocument();
    expect(screen.getByText(/অভিভাবকের সাথে মসজিদে/)).toBeInTheDocument();
    expect(screen.getByText(/ইশার নামাজের পর দ্রুত ঘুমানোর/)).toBeInTheDocument();
    expect(screen.getByText(/ছবি, ফোন নম্বর, বাসার ঠিকানা/)).toBeInTheDocument();
  });

  it("renders AppHeader with skip-to-content link and 44px minimum touch targets", () => {
    render(<AppHeader />);

    const skipLink = screen.getByRole("link", { name: "মূল বিষয়বস্তুতে যান" });
    expect(skipLink).toHaveAttribute("href", "#main-content");

    const nav = screen.getByRole("navigation", { name: "প্রধান নেভিগেশন" });
    expect(nav).toBeInTheDocument();

    const homeNavLink = screen.getByRole("link", { name: "হোম" });
    expect(homeNavLink.className).toContain("min-h-11");
    expect(homeNavLink.className).toContain("min-w-11");
  });

  it("renders AppFooter with apolitical and community-oriented guidance", () => {
    render(<AppFooter />);

    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getByText(/সম্পূর্ণ অরাজনৈতিক/)).toBeInTheDocument();
    expect(screen.getByText(/ফজরের আলোয় জাগুক বাংলাদেশ/)).toBeInTheDocument();
  });
});
