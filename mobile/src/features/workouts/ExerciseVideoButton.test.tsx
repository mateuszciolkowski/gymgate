import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { ExerciseVideoButton } from "./ExerciseVideoButton";

const mockSetup = jest.fn();
jest.mock("expo-video", () => {
  const { View } = jest.requireActual("react-native");
  return {
    useVideoPlayer: (source: unknown, fn?: (p: object) => void) => {
      const player = { loop: false, muted: false, play: jest.fn(), source };
      fn?.(player);
      mockSetup(player);
      return player;
    },
    VideoView: (props: object) => <View testID="video-view" {...props} />,
  };
});
jest.mock("expo", () => ({ ...jest.requireActual("expo"), useEvent: () => ({ status: "readyToPlay" }) }));
jest.mock("@/features/exercises/videoCache", () => ({ localVideoUri: () => null }));

describe("ExerciseVideoButton (app)", () => {
  it("renders nothing without a video", async () => {
    await renderThemed(<ExerciseVideoButton videoUrl={null} exerciseName="Przysiad" />);
    expect(screen.queryByText("Zobacz filmik")).toBeNull();
  });

  it("opens a looping, muted video of the exercise", async () => {
    await renderThemed(<ExerciseVideoButton videoUrl="exercise-videos/squat_x.mp4" exerciseName="Przysiad" />);
    await fireEvent.press(screen.getByText("Zobacz filmik"));
    expect(screen.getByTestId("video-view")).toBeTruthy();
    const player = mockSetup.mock.calls.at(-1)![0];
    expect(player.loop).toBe(true);
    expect(player.muted).toBe(true);
    expect(String(player.source)).toMatch(/\/uploads\/exercise-videos\/squat_x\.mp4$/);
  });
});
