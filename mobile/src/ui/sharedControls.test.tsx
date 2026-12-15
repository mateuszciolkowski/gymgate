import { fireEvent, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { radius } from "@/theme";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { TextField } from "./FormField";
import { MIN_TOUCH, touchBox } from "./touch";
import { renderThemed } from "./testUtils";

describe("shared controls (#174)", () => {
  it.each(["primary", "secondary", "ghost", "danger"] as const)("Button variant %s calls onPress", async (variant) => {
    const onPress = jest.fn();
    await renderThemed(
      <Button variant={variant} onPress={onPress}>
        Anuluj
      </Button>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Anuluj" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("radius tokens are at most 4 values", () => {
    expect(Object.keys(radius).length).toBeLessThanOrEqual(4);
  });

  it("IconButton has an accessible name, a 44x44 touch box and fires onPress", async () => {
    const onPress = jest.fn();
    await renderThemed(
      <IconButton label="Zamknij" size={32} onPress={onPress}>
        <Text>x</Text>
      </IconButton>,
    );
    const b = screen.getByRole("button", { name: "Zamknij" });
    const box = touchBox(32, 32, b.props.hitSlop);
    expect(box.width).toBeGreaterThanOrEqual(MIN_TOUCH);
    expect(box.height).toBeGreaterThanOrEqual(MIN_TOUCH);
    await fireEvent.press(b);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("IconButton is inert when disabled", async () => {
    const onPress = jest.fn();
    await renderThemed(
      <IconButton label="Zamknij" disabled onPress={onPress}>
        <Text>x</Text>
      </IconButton>,
    );
    await fireEvent.press(screen.getByRole("button"));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("TextField forwards text changes", async () => {
    const onChangeText = jest.fn();
    await renderThemed(<TextField placeholder="np. A" onChangeText={onChangeText} />);
    await fireEvent.changeText(screen.getByPlaceholderText("np. A"), "x");
    expect(onChangeText).toHaveBeenCalledWith("x");
  });
});
