import { describe, expect, it } from "vitest";
import { renderMailHtml } from "./mailer.js";

describe("renderMailHtml", () => {
  it("escapes user data and renders the button link", () => {
    const html = renderMailHtml({
      heading: "Reset hasła",
      paragraphs: ['Cześć <script>alert("x")</script>,'],
      button: { label: "Ustaw nowe hasło", url: "http://localhost:5173/reset-password?token=a&b=1" },
      note: "Jeśli to nie Ty, zignoruj.",
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(html).toContain('href="http://localhost:5173/reset-password?token=a&amp;b=1"');
    expect(html).toContain("Ustaw nowe hasło");
    expect(html).toContain("Jeśli to nie Ty, zignoruj.");
  });

  it("omits the button block when there is no button", () => {
    const html = renderMailHtml({ heading: "Info", paragraphs: ["Tekst"] });
    expect(html).not.toContain("Jeśli przycisk nie działa");
  });
});
