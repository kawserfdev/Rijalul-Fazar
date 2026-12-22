import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SafetyPage from "@/app/safety/page";

afterEach(cleanup);

describe("Parent Safety Guide page", () => {
  it("renders guardian supervision, rotation, early sleep and strict restrictions", () => {
    render(<SafetyPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /অভিভাবক সহায়িকা ও শিশু সুরক্ষা গাইড/ })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/অভিভাবক/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/পালাক্রম/).length).toBeGreaterThan(0);
    expect(screen.getByText(/তত্ত্বাবধানহীন সাক্ষাৎ নয়/)).toBeInTheDocument();
    expect(screen.getByText(/ইশার পর দ্রুত ঘুম/)).toBeInTheDocument();
    expect(screen.getByText(/নিরাপদ যাতায়াত/)).toBeInTheDocument();
    expect(screen.getByText(/কঠোর গোপনীয়তা/)).toBeInTheDocument();
    expect(screen.getAllByText(/ছবি/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /অঙ্গীকার/ }).length).toBeGreaterThan(0);
  });
});
