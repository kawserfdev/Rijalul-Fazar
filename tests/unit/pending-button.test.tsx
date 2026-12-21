import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PendingButton } from "@/components/ui/PendingButton";

afterEach(cleanup);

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
