import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ActionButton, PendingButton, PendingLink } from "@/components/ui/PendingButton";
import { vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

afterEach(() => {
  cleanup();
  navigation.pathname = "/";
  vi.useRealTimers();
});

describe("PendingButton", () => {
  it("shows Bangla pending text, spinner state and disables while submitting", async () => {
    let resolveAction: () => void = () => {};
    const action = () =>
      new Promise<void>((resolve) => {
        resolveAction = resolve;
      });
    render(
      <form action={action}>
        <PendingButton>অনুমোদন</PendingButton>
      </form>
    );
    fireEvent.click(screen.getByRole("button", { name: "অনুমোদন" }));
    const pending = await screen.findByRole("button", { name: /অপেক্ষা করুন/ });
    expect(pending).toBeDisabled();
    expect(pending).toHaveAttribute("aria-busy", "true");
    resolveAction();
    await waitFor(() => expect(screen.getByRole("button", { name: "অনুমোদন" })).toBeEnabled());
  });
});

describe("ActionButton", () => {
  it("shows pending state on click and ignores double clicks", async () => {
    const onClick = vi.fn();
    render(<ActionButton onClick={onClick}>ডাউনলোড করুন</ActionButton>);
    const button = screen.getByRole("button", { name: "ডাউনলোড করুন" });
    fireEvent.click(button);
    fireEvent.click(button);
    const pending = await screen.findByRole("button", { name: /অপেক্ষা করুন/ });
    expect(pending).toBeDisabled();
    expect(pending).toHaveAttribute("aria-busy", "true");
    expect(onClick).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByRole("button", { name: "ডাউনলোড করুন" })).toBeEnabled());
  });

  it("shows pending state from the pending prop (form submits)", () => {
    render(
      <ActionButton type="submit" pending>
        অঙ্গীকার করুন
      </ActionButton>
    );
    const pending = screen.getByRole("button", { name: /অপেক্ষা করুন/ });
    expect(pending).toBeDisabled();
    expect(pending).toHaveAttribute("aria-busy", "true");
  });
});

describe("PendingLink", () => {
  it("shows pending state after click", async () => {
    render(<PendingLink href="/pledge">অঙ্গীকার</PendingLink>);
    fireEvent.click(screen.getByRole("link", { name: "অঙ্গীকার" }));
    const pending = await screen.findByRole("link", { name: /অপেক্ষা করুন/ });
    expect(pending).toHaveAttribute("aria-busy", "true");
  });

  it("only the clicked link shows pending, and it resets on route change", async () => {
    const { rerender } = render(
      <nav>
        <PendingLink href="/pledge">অঙ্গীকার</PendingLink>
        <PendingLink href="/mosques">মসজিদ</PendingLink>
      </nav>
    );
    fireEvent.click(screen.getByRole("link", { name: "অঙ্গীকার" }));
    expect(await screen.findByRole("link", { name: /অপেক্ষা করুন/ })).toHaveAttribute(
      "aria-busy",
      "true"
    );
    // The other nav link is untouched.
    expect(screen.getByRole("link", { name: "মসজিদ" })).toHaveAttribute("aria-busy", "false");
    // Navigation completes: pathname changes, header persists, pending clears.
    navigation.pathname = "/pledge";
    rerender(
      <nav>
        <PendingLink href="/pledge">অঙ্গীকার</PendingLink>
        <PendingLink href="/mosques">মসজিদ</PendingLink>
      </nav>
    );
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "অঙ্গীকার" })).toHaveAttribute("aria-busy", "false")
    );
  });

  it("same-page click does not stick in pending", async () => {
    vi.useFakeTimers();
    navigation.pathname = "/pledge";
    render(<PendingLink href="/pledge">অঙ্গীকার</PendingLink>);
    fireEvent.click(screen.getByRole("link", { name: "অঙ্গীকার" }));
    expect(screen.getByRole("link", { name: /অপেক্ষা করুন/ })).toHaveAttribute("aria-busy", "true");
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(screen.getByRole("link", { name: "অঙ্গীকার" })).toHaveAttribute("aria-busy", "false");
  });

  it("safety timeout clears pending if navigation never happens", async () => {
    vi.useFakeTimers();
    render(<PendingLink href="/pledge">অঙ্গীকার</PendingLink>);
    fireEvent.click(screen.getByRole("link", { name: "অঙ্গীকার" }));
    expect(screen.getByRole("link", { name: /অপেক্ষা করুন/ })).toHaveAttribute("aria-busy", "true");
    act(() => {
      vi.advanceTimersByTime(10001);
    });
    expect(screen.getByRole("link", { name: "অঙ্গীকার" })).toHaveAttribute("aria-busy", "false");
  });
});
