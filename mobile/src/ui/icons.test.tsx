import { render } from "@testing-library/react-native";
import { processColor } from "react-native";
import { ICON_NAMES, Icon } from "./icons";
import { themes } from "@/theme";
import { iconSets } from "./iconSets.generated";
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
      "brand",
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
    const { toJSON } = await renderThemed(<Icon name="trash" color="#fff" />, "grafit-light");
    // react-native-svg passes caps and joins as native enums: square = 2, miter = 0 (round = 1).
    expect(strokeOf(toJSON())).toMatchObject({ strokeWidth: 2.4, strokeLinecap: 2, strokeLinejoin: 0 });
  });
  it("keeps each icon's own stroke in a classic theme", async () => {
    const { toJSON } = await renderThemed(<Icon name="trash" color="#fff" />, "dark");
    expect(strokeOf(toJSON())).toMatchObject({ strokeWidth: 1.5 });
  });
  it("draws the theme's icon set: pixel home in Bursztyn, its own stroke ignored", async () => {
    const { toJSON } = await renderThemed(<Icon name="home" strokeWidth={9} color="#fff" />, "bursztyn-dark");
    const d = JSON.stringify(toJSON());
    expect(d).toContain(iconSets.pixel!.home!.nodes[0]![1].d as string);
    expect(d).not.toContain('"strokeWidth":9');
  });
  it("keeps the default drawing in a classic theme", async () => {
    const { toJSON } = await renderThemed(<Icon name="home" color="#fff" />, "dark");
    expect(JSON.stringify(toJSON())).toContain("M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z");
  });
  it("draws the app aliases (plusLines) from the set and colours accent nodes with a1", async () => {
    const plus = JSON.stringify((await renderThemed(<Icon name="plusLines" color="#fff" />, "bursztyn-light")).toJSON());
    expect(plus).toContain(iconSets.pixel!.plus!.nodes[0]![1].d as string);
    const home = JSON.stringify((await render(<Icon name="home" size={24} color="#fff" theme={themes["granat-dark"]} />)).toJSON());
    expect(themes["granat-dark"].iconSet).toBe("duotone");
    // The door is the accent node: react-native-svg stores colours as processColor() numbers.
    expect(home).toContain(`"payload":${processColor(themes["granat-dark"].colors.a1) as number}`);
  });
  it("drops the faint duotone background circle below 16px", async () => {
    const circles = async (size: number) =>
      (JSON.stringify((await render(<Icon name="chevronRight" size={size} color="#fff" theme={themes["granat-dark"]} />)).toJSON()).match(/"r":10/g) ?? []).length;
    expect(await circles(20)).toBe(1);
    expect(await circles(11)).toBe(0);
  });
});
