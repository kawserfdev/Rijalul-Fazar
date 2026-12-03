import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GlobalError from "@/app/error";
import Loading from "@/app/loading";
import NotFound from "@/app/not-found";
import HomePage from "@/app/page";

afterEach(cleanup);

describe("App Router pages and global states", () => {
  it("renders HomePage with Bangla mission, safety banner, and honest empty status", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /নিরাপদ ও নিয়মিত ফজরের নামাজের অভ্যাস/ })
    ).toBeInTheDocument();
    expect(screen.getByText(/অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveAttribute("data-status-variant", "empty");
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
