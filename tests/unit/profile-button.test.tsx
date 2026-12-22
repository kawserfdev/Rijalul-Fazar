import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AppHeader } from "@/components/layout/AppHeader";
import { ProfileButton } from "@/components/layout/ProfileButton";

afterEach(cleanup);

describe("ProfileButton", () => {
  it("logged out: লগইন / নিবন্ধন button links to /login", () => {
    render(<ProfileButton loggedIn={false} />);
    const link = screen.getByRole("link", { name: "লগইন / নিবন্ধন" });
    expect(link).toHaveAttribute("href", "/login");
    expect(link.className).toContain("min-h-10");
  });

  it("logged in: প্রোফাইল button links to /my", () => {
    render(<ProfileButton loggedIn variant="hero" />);
    const link = screen.getByRole("link", { name: "প্রোফাইল" });
    expect(link).toHaveAttribute("href", "/my");
  });

  it("header shows profile button instead of plain Login link when logged in", () => {
    render(<AppHeader loggedIn />);
    expect(screen.getByRole("link", { name: "প্রোফাইল" })).toHaveAttribute("href", "/my");
    expect(screen.queryByRole("link", { name: "লগইন / নিবন্ধন" })).not.toBeInTheDocument();
  });
});
