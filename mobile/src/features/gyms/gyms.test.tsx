import { fireEvent, screen } from "@testing-library/react-native";
import { createGym, setDefaultGym } from "@/db/repositories";
import { outboxOps, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { GymField } from "./GymField";

let mockWorld: { db: Db; ctx: Ctx };
jest.mock("@/providers", () => ({
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.db),
  useAction: () => (fn: (ctx: Ctx) => unknown) => fn(mockWorld.ctx),
}));

const none = { gymId: null, gymName: "" };

describe("GymField (#249)", () => {
  beforeEach(() => {
    mockWorld = setupWorld();
  });

  it("shows the default gym first and finds another one by address without diacritics", async () => {
    const home = createGym(mockWorld.ctx, { name: "Dom" });
    const other = createGym(mockWorld.ctx, { name: "Zdrofit", street: "Długa 3", city: "Gdańsk" });
    setDefaultGym(mockWorld.ctx, home.id);
    const onChange = jest.fn();
    await renderThemed(<GymField testID="gym" value={none} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId("gym"));
    expect(screen.getByText("domyślna")).toBeOnTheScreen();
    expect(screen.queryByText("Zdrofit")).toBeNull();
    expect(screen.getByText("© OpenStreetMap")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("gym-search"), "gdansk dluga");
    await fireEvent.press(screen.getByTestId(`gym-${other.id}`));
    expect(onChange).toHaveBeenCalledWith({ gymId: other.id, gymName: "Zdrofit" });
    expect(screen.queryByTestId("gym-search")).toBeNull();
  });

  it("adds a missing gym with the typed name and picks it", async () => {
    const onChange = jest.fn();
    await renderThemed(<GymField testID="gym" value={none} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId("gym"));
    await fireEvent.changeText(screen.getByTestId("gym-search"), "Garaż");
    expect(screen.getByText("Nie ma takiej siłowni na liście.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("gym-add"));
    expect(screen.queryByTestId("gym-global")).toBeNull();
    await fireEvent.press(screen.getByTestId("gym-add-save"));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ gymName: "Garaż" }));
    expect(outboxOps(mockWorld.db)).toMatchObject([{ type: "gym.create", name: "Garaż" }]);
  });

  it("an admin can make the new gym visible to everyone", async () => {
    mockWorld = setupWorld({ isAdmin: true });
    await renderThemed(<GymField testID="gym" value={none} onChange={jest.fn()} />);
    await fireEvent.press(screen.getByTestId("gym"));
    await fireEvent.press(screen.getByTestId("gym-add"));
    await fireEvent.changeText(screen.getByTestId("gym-name"), "Nowa");
    await fireEvent.press(screen.getByTestId("gym-global"));
    await fireEvent.press(screen.getByTestId("gym-add-save"));
    expect(outboxOps(mockWorld.db)).toMatchObject([{ type: "gym.create", isGlobal: true }]);
  });
});
