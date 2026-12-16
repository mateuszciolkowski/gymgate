import { render } from "@testing-library/react-native";
import { ICON_NAMES, Icon } from "./icons";
import { renderThemed } from "./testUtils";

type JsonNode = { props: Record<string, unknown>; children: (JsonNode | string)[] | null };
/** Props of the first node that sets a stroke width (the icon's <G>). */
function strokeOf(node: unknown): Record<string, unknown> | undefined {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) return node.map(strokeOf).find(Boolean);
  const n = node as JsonNode;
  return n.props.strokeWidth !== undefined ? n.props : strokeOf(n.children);
}

describe("Icon", () => {
  it("exposes the PWA icon set", () => {
    for (const n of [
      "archive",
      "chart",
      "dumbbell",
      "edit",
      "menu",
      "photo",
      "plus",
      "trash",
      "settings",
    ]) {
      expect(ICON_NAMES).toContain(n);
    }
  });
  it("renders every icon without throwing", async () => {
    for (const name of ICON_NAMES) {
      await expect(render(<Icon name={name} color="#fff" />)).resolves.toBeDefined();
    }
  });
  it("restyles the stroke, caps and joins in a crazy theme and keeps the shape", async () => {
    const { toJSON } = await renderThemed(<Icon name="trash" color="#fff" />, "kontrast-light");
    // react-native-svg passes caps and joins as native enums: square = 2, miter = 0 (round = 1).
    expect(strokeOf(toJSON())).toMatchObject({ strokeWidth: 2.5, strokeLinecap: 2, strokeLinejoin: 0 });
  });
  it("keeps each icon's own stroke in a classic theme", async () => {
    const { toJSON } = await renderThemed(<Icon name="trash" color="#fff" />, "dark");
    expect(strokeOf(toJSON())).toMatchObject({ strokeWidth: 1.5 });
  });
});
