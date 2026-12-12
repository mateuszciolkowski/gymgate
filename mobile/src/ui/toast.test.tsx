import { act, screen } from "@testing-library/react-native";
import { renderThemed } from "./testUtils";
import { showToast } from "./toast";
import { ToastHost } from "./ToastHost";

describe("ToastHost (#208)", () => {
  afterEach(() => jest.useRealTimers());

  it("shows a message from showToast and hides it after 4 s", async () => {
    jest.useFakeTimers();
    await renderThemed(<ToastHost />);
    expect(screen.queryByTestId("toast")).toBeNull();
    await act(() => showToast("Nie udało się usunąć planu"));
    expect(screen.getByText("Nie udało się usunąć planu")).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTime(4000));
    expect(screen.queryByTestId("toast")).toBeNull();
  });
});
