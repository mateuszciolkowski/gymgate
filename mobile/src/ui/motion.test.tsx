import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { Enter, Glow } from "./motion";

let mockReduced = false;
jest.mock("react-native-reanimated", () => ({ __esModule: true, ...jest.requireActual("react-native-reanimated"), useReducedMotion: () => mockReduced }));

const opacity = () => (screen.getByTestId("part") as unknown as { props: { style: unknown } }).props.style;
const enter = (over: Partial<Parameters<typeof Enter>[0]> = {}) => (
  <Enter testID="part" from={{ y: 20 }} ms={200} {...over}>
    <Text>Treść</Text>
  </Enter>
);

describe("motion (#613)", () => {
  beforeEach(() => {
    mockReduced = false;
  });

  it("starts out of place when it plays, in place when it only waits for a change", async () => {
    const { unmount } = await render(enter());
    expect(JSON.stringify(opacity())).toContain('"opacity":0');
    await unmount();
    await render(enter({ play: false }));
    expect(JSON.stringify(opacity())).toContain('"opacity":1');
  });

  it("with reduced motion the content is simply there, without a glow", async () => {
    mockReduced = true;
    await render(
      <>
        {enter()}
        <Glow color="red" />
      </>,
    );
    expect(JSON.stringify(opacity())).toContain('"opacity":1');
    expect(JSON.stringify(screen.toJSON())).not.toContain("red");
  });
});
