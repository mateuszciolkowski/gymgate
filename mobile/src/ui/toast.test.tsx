import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "./testUtils";
import { showRetryToast, showToast } from "./toast";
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

  it("a toast with „Ponów” runs the retry once and closes; it stays past 4 s", async () => {
    jest.useFakeTimers();
    const retry = jest.fn();
    await renderThemed(<ToastHost />);
    await act(() => showRetryToast("Nie udało się wyeksportować treningów", retry));
    await act(() => jest.advanceTimersByTime(4000));
    await act(() => fireEvent.press(screen.getByRole("button", { name: "Ponów" })));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("toast")).toBeNull();
  });

  it("a toast with an action hides itself after 8 s", async () => {
    jest.useFakeTimers();
    await renderThemed(<ToastHost />);
    await act(() => showToast("Błąd", { label: "Ponów", onPress: () => {} }));
    await act(() => jest.advanceTimersByTime(8000));
    expect(screen.queryByTestId("toast")).toBeNull();
  });
});
