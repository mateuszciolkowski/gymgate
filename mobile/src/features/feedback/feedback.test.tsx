import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { HttpError, NetworkError } from "@/api/errors";
import { NETWORK_TEXT } from "@/features/auth/messages";
import { renderThemed } from "@/ui/testUtils";
import { FeedbackModal, LIMITED_FEEDBACK, QUEUED_FEEDBACK, SHORT_FEEDBACK } from "./FeedbackModal";

describe("FeedbackModal (#104)", () => {
  it("sends type, trimmed message and the app context, then thanks the user", async () => {
    const send = jest.fn().mockResolvedValue("sent");
    await renderThemed(<FeedbackModal screen="stats" send={send} onClose={jest.fn()} />);
    expect(screen.getByText(/będzie publiczne na GitHubie/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("feedback-type-IDEA"));
    await fireEvent.changeText(screen.getByTestId("feedback-message"), "  Dodajcie ciemny motyw  ");
    await fireEvent.press(screen.getByTestId("feedback-submit"));
    await waitFor(() => expect(screen.getByTestId("feedback-done")).toBeOnTheScreen());
    expect(send).toHaveBeenCalledWith({
      type: "IDEA",
      message: "Dodajcie ciemny motyw",
      context: expect.objectContaining({ client: "app", screen: "stats", platform: expect.any(String) }),
    });
  });

  it("does not send a too short message", async () => {
    const send = jest.fn();
    await renderThemed(<FeedbackModal screen="stats" send={send} onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("feedback-message"), " a ");
    await fireEvent.press(screen.getByTestId("feedback-submit"));
    expect(screen.getByTestId("feedback-error")).toHaveTextContent(SHORT_FEEDBACK);
    expect(send).not.toHaveBeenCalled();
  });

  it("shows the server or network error and keeps the typed text", async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce(new HttpError(500, "Błąd serwera", {}))
      .mockRejectedValueOnce(new NetworkError("offline"));
    await renderThemed(<FeedbackModal screen="plans" send={send} onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("feedback-message"), "Coś nie działa");
    await fireEvent.press(screen.getByTestId("feedback-submit"));
    await waitFor(() => expect(screen.getByTestId("feedback-error")).toHaveTextContent("Błąd serwera"));
    await fireEvent.press(screen.getByTestId("feedback-submit"));
    await waitFor(() => expect(screen.getByTestId("feedback-error")).toHaveTextContent(NETWORK_TEXT));
    expect(screen.getByTestId("feedback-message").props.value).toBe("Coś nie działa");
  });

  it("says a report written offline was saved and will be sent later (#144)", async () => {
    const send = jest.fn().mockResolvedValue("queued");
    await renderThemed(<FeedbackModal screen="trainings" send={send} onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("feedback-message"), "Wysłane bez internetu");
    await fireEvent.press(screen.getByTestId("feedback-submit"));
    await waitFor(() => expect(screen.getByTestId("feedback-done")).toHaveTextContent(QUEUED_FEEDBACK));
  });

  it("says a report refused by the rate limit was saved and will be sent later (#157)", async () => {
    const send = jest.fn().mockResolvedValue("limited");
    await renderThemed(<FeedbackModal screen="trainings" send={send} onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("feedback-message"), "Kolejna uwaga");
    await fireEvent.press(screen.getByTestId("feedback-submit"));
    await waitFor(() => expect(screen.getByTestId("feedback-done")).toHaveTextContent(LIMITED_FEEDBACK));
  });
});
