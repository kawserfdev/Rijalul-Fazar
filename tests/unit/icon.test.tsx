import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Icon } from "@/components/ui/Icon";

afterEach(cleanup);

describe("Material Symbols Icon", () => {
  it("renders the design icon name with aria-hidden", () => {
    const { container } = render(<Icon name="mosque" size={22} />);
    const el = container.querySelector(".material-symbols-outlined");
    expect(el).toHaveTextContent("mosque");
    expect(el).toHaveAttribute("aria-hidden", "true");
    expect(el).toHaveStyle({ fontSize: "22px" });
  });
});
