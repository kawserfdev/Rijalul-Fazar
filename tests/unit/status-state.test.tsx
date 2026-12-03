import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StatusState } from "@/components/ui/StatusState";

afterEach(cleanup);

describe("StatusState", () => {
  it("renders loading state with polite status role and aria-busy", () => {
    render(
      <StatusState
        variant="loading"
        title="পৃষ্ঠা লোড হচ্ছে"
        description="অনুগ্রহ করে অপেক্ষা করুন।"
      />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.getByRole("heading", { name: "পৃষ্ঠা লোড হচ্ছে" })).toBeInTheDocument();
  });

  it("renders empty state with optional accessible link action", () => {
    render(
      <StatusState
        variant="empty"
        title="কোনো তথ্য নেই"
        description="এখনো কোনো রেকর্ড যোগ করা হয়নি।"
        actionLabel="হোমে যান"
        actionHref="/"
      />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "false");
    const link = screen.getByRole("link", { name: "হোমে যান" });
    expect(link).toHaveAttribute("href", "/");
    expect(link.className).toContain("min-h-11");
  });

  it("renders error state with alert role and invokes retry handler", () => {
    const onRetry = vi.fn();
    render(
      <StatusState
        variant="error"
        title="সমস্যা হয়েছে"
        description="আবার চেষ্টা করুন।"
        actionLabel="পুনরায় চেষ্টা"
        onAction={onRetry}
      />
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveAttribute("aria-live", "assertive");
    const button = screen.getByRole("button", { name: "পুনরায় চেষ্টা" });
    expect(button.className).toContain("min-h-11");
    fireEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders success state with Bangla badge and description", () => {
    render(
      <StatusState
        variant="success"
        title="সম্পন্ন হয়েছে"
        description="আপনার কাজটি সফলভাবে সম্পন্ন হয়েছে।"
      />
    );

    expect(screen.getByRole("status")).toHaveAttribute("data-status-variant", "success");
    expect(screen.getByText("সফল")).toBeInTheDocument();
    expect(screen.getByText("আপনার কাজটি সফলভাবে সম্পন্ন হয়েছে।")).toBeInTheDocument();
  });
});
