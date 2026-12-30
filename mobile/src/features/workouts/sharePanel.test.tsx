import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Share } from "react-native";
import { HttpError } from "@/api/errors";
import { computeWorkoutSummary } from "@/domain/workoutSummary";
import { renderThemed } from "@/ui/testUtils";
import { SharePanel } from "./SharePanel";

const mockApi = { get: jest.fn(), post: jest.fn(), delete: jest.fn() };
jest.mock("@/providers", () => ({ useSession: () => ({ session: { api: mockApi } }), useDb: () => ({ db: null }) }));
const mockToast = jest.fn();
jest.mock("@/ui", () => ({ ...jest.requireActual("@/ui"), showToast: (m: string) => mockToast(m) }));
const mockPicture = jest.fn(async () => {});
jest.mock("./ShareCard", () => ({
  ShareCard: ({ ref, picture }: { ref: { current: unknown }; picture: unknown }) => {
    ref.current = { share: () => mockPicture(...([JSON.stringify(picture)] as unknown as [])) };
    return null;
  },
}));

const URL = "/api/shares/workouts/w1";
const panel = () => renderThemed(<SharePanel workoutId="w1" workout={{ name: "Push", date: "2026-12-30T12:00:00Z" }} summary={computeWorkoutSummary([], 60)} />);

describe("SharePanel (#661, ADR 156)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockApi.get.mockResolvedValue({ data: null });
  });

  it("makes a link on a tap, sends it and switches it off", async () => {
    mockApi.post.mockResolvedValue({ data: { token: "abc" } });
    mockApi.delete.mockResolvedValue({ data: null });
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    await panel();
    expect(mockApi.post).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("share-link-create"));
    await waitFor(() => expect(screen.getByTestId("share-link")).toHaveTextContent(/\/trening\/abc$/));
    expect(mockApi.post).toHaveBeenCalledWith(URL);
    await fireEvent.press(screen.getByTestId("share-link-send"));
    expect(share).toHaveBeenCalledWith({ message: expect.stringMatching(/\/trening\/abc$/) });
    await fireEvent.press(screen.getByTestId("share-link-off"));
    await waitFor(() => expect(screen.queryByTestId("share-link")).toBeNull());
    expect(mockApi.delete).toHaveBeenCalledWith(URL);
  });

  it("shows a link made before", async () => {
    mockApi.get.mockResolvedValue({ data: { token: "old" } });
    await panel();
    await waitFor(() => expect(screen.getByTestId("share-link")).toHaveTextContent(/\/trening\/old$/));
  });

  it("says when the server does not have the workout yet; the picture still works", async () => {
    mockApi.post.mockRejectedValue(new HttpError(404, "Trening nie znaleziony", {}));
    await panel();
    await fireEvent.press(screen.getByTestId("share-link-create"));
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("Ten trening jeszcze się zapisuje. Spróbuj za chwilę."));
    await fireEvent.press(screen.getByTestId("share-picture"));
    expect(mockPicture).toHaveBeenCalledWith(expect.stringContaining("Push"));
  });
});
