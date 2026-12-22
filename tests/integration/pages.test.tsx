import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GlobalError from "@/app/error";
import Loading from "@/app/loading";
import NotFound from "@/app/not-found";
vi.mock("server-only", () => ({}));

import HomePage from "@/app/page";
import AboutPage from "@/app/about/page";

afterEach(cleanup);

describe("App Router pages and global states", () => {
  it("renders HomePage with Bangla mission, safety banner, and honest empty status", async () => {
    render(await HomePage());

    expect(screen.getByRole("heading", { level: 1, name: /ফজরের আলোয়/ })).toBeInTheDocument();
    expect(screen.getByText(/আমাদের প্রধান উদ্যোগসমূহ/)).toBeInTheDocument();
    expect(screen.getAllByText(/বাংলাদেশে ফজরের অংশগ্রহণ/).length).toBeGreaterThan(0);
    expect(screen.getByText(/কমিউনিটি পরিসংখ্যান/)).toBeInTheDocument();
    // Fabricated reference-image stats must never appear.
    expect(screen.queryByText(/৫,৪৭৮/)).not.toBeInTheDocument();
    expect(screen.queryByText(/১,২৫০/)).not.toBeInTheDocument();
  });

  it("shows live status instead of demo banner when Supabase env is configured", async () => {
    const keys = [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "CHECKIN_DEDUPE_SALT",
    ] as const;
    const saved = keys.map((key) => process.env[key]);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-key-123456";
    process.env.CHECKIN_DEDUPE_SALT = "test-salt-value-at-least-32-chars-long";
    try {
      render(await HomePage());
      expect(screen.getByText(/আসল হিসাব/)).toBeInTheDocument();
      expect(screen.queryByText(/ডেমো মোডে চলছে/)).not.toBeInTheDocument();
    } finally {
      keys.forEach((key, index) => {
        if (saved[index] === undefined) delete process.env[key];
        else process.env[key] = saved[index];
      });
    }
  });

  it("renders AboutPage with policy and child-safety commitments", () => {
    render(<AboutPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: /আমাদের সম্পর্কে ও নীতিমালা/ })
    ).toBeInTheDocument();
    expect(screen.getByText(/আমরা যা কখনোই করি না/)).toBeInTheDocument();
    expect(screen.getByText(/শিশুদের কোনো পাবলিক প্রোফাইল/)).toBeInTheDocument();
  });

  it("renders global Loading state", () => {
    render(<Loading />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
  });

  it("renders global Error state without exposing raw error details", () => {
    const reset = vi.fn();
    const secretError = new Error("INTERNAL_DB_SECRET_LEAK_TEST");

    render(<GlobalError error={secretError} reset={reset} />);

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/INTERNAL_DB_SECRET_LEAK_TEST/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "আবার চেষ্টা করুন" }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("renders NotFound page with accessible link back home", () => {
    render(<NotFound />);

    expect(screen.getByText(/৪০৪/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "হোম পৃষ্ঠায় ফিরে যান" })).toHaveAttribute("href", "/");
  });
});
