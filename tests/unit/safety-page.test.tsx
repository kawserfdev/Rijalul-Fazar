import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SafetyPage from "@/app/safety/page";

afterEach(cleanup);

describe("Parent Safety Guide page", () => {
  it("renders guardian supervision, rotation, early sleep and strict restrictions", () => {
    render(<SafetyPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা/ })
    ).toBeInTheDocument();
    expect(screen.getByText(/অভিভাবকের তত্ত্বাবধানে অংশগ্রহণ/)).toBeInTheDocument();
    expect(screen.getAllByText(/পালাক্রম/).length).toBeGreaterThan(0);
    expect(screen.getByText(/তত্ত্বাবধানহীন সাক্ষাৎ নয়/)).toBeInTheDocument();
    expect(screen.getByText(/ইশার পর দ্রুত ঘুম/)).toBeInTheDocument();
    expect(screen.getByText(/নিরাপদ যাতায়াত/)).toBeInTheDocument();
    expect(screen.getByText(/কঠোর নিষেধাজ্ঞা/)).toBeInTheDocument();
    expect(screen.getByText(/শিশুর ছবি সংগ্রহ বা প্রকাশ করা হবে না/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "অঙ্গীকার করুন" })).toHaveAttribute("href", "/pledge");
  });
});
