import { fireEvent, screen } from "@testing-library/react-native";
import { eq } from "drizzle-orm";
import * as Location from "expo-location";
import { createGym, setDefaultGym } from "@/db/repositories";
import { gyms } from "@/db/schema";
import { outboxOps, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { GymField } from "./GymField";

jest.mock("expo-location", () => ({ Accuracy: { Balanced: 3 }, requestForegroundPermissionsAsync: jest.fn(), getCurrentPositionAsync: jest.fn() }));
let mockOnline = true;
// The native map has no Jest build: the stand-in lists the gyms it was given as markers.
jest.mock("./GymMap", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    GymMap: ({ gyms, onPick }: { gyms: Array<{ id: string }>; onPick: (g: unknown) => void }) => gyms.map((g) => <Text key={g.id} testID={`marker-${g.id}`} onPress={() => onPick(g)} />),
  };
});

let mockWorld: { db: Db; ctx: Ctx };
let mockActionError: Error | null = null;
jest.mock("@/providers", () => ({
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.db),
  useSync: () => ({ offline: !mockOnline }),
  useAction: () => (fn: (ctx: Ctx) => unknown) => {
    if (mockActionError) throw mockActionError;
    return fn(mockWorld.ctx);
  },
}));

const none = { gymId: null, gymName: "" };

describe("GymField (#249)", () => {
  beforeEach(() => {
    mockWorld = setupWorld();
  });

  it("shows the default gym first and finds another one by address without diacritics", async () => {
    const home = createGym(mockWorld.ctx, { name: "Dom" });
    const other = createGym(mockWorld.ctx, { name: "Zdrofit", street: "Długa 3", city: "Gdańsk" });
    mockWorld.db.update(gyms).set({ creatorUserId: null }).where(eq(gyms.id, other.id)).run();
    createGym(mockWorld.ctx, { name: "Garaż" });
    setDefaultGym(mockWorld.ctx, home.id);
    const onChange = jest.fn();
    await renderThemed(<GymField testID="gym" value={none} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId("gym"));
    expect(screen.getByText("domyślna")).toBeOnTheScreen();
    // An own gym is there without a search, so it can be changed; one of the catalogue has to be found.
    expect(screen.getByText("Garaż")).toBeOnTheScreen();
    expect(screen.queryByText("Zdrofit")).toBeNull();
    expect(screen.getByText("© OpenStreetMap")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("gym-search"), "gdansk dluga");
    await fireEvent.press(screen.getByTestId(`gym-${other.id}`));
    expect(onChange).toHaveBeenCalledWith({ gymId: other.id, gymName: "Zdrofit" });
    expect(screen.queryByTestId("gym-search")).toBeNull();
  });

  it("links to the page of the chosen gym only when it has one (ADR 164)", async () => {
    const gym = createGym(mockWorld.ctx, { name: "Siła" });
    const field = <GymField testID="gym" value={{ gymId: gym.id, gymName: "Siła" }} onChange={jest.fn()} />;
    const { unmount } = await renderThemed(field);
    await fireEvent.press(screen.getByTestId("gym"));
    expect(screen.queryByTestId("gym-website")).toBeNull();
    await unmount();
    mockWorld.db.update(gyms).set({ website: "https://sila.pl" }).run();
    await renderThemed(field);
    await fireEvent.press(screen.getByTestId("gym"));
    expect(screen.getByTestId("gym-website")).toHaveTextContent("Strona siłowni");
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

  it("changes and deletes an own gym, not a shared one", async () => {
    const own = createGym(mockWorld.ctx, { name: "Garaż", city: "Radom" });
    mockWorld.db.insert(gyms).values({ ...own, id: "shared", name: "Garaż Wspólny", creatorUserId: null }).run();
    const onChange = jest.fn();
    await renderThemed(<GymField testID="gym" value={{ gymId: own.id, gymName: "Garaż" }} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId("gym"));
    await fireEvent.changeText(screen.getByTestId("gym-search"), "garaz");
    expect(screen.getByTestId("gym-shared")).toBeOnTheScreen();
    expect(screen.queryByTestId("gym-edit-shared")).toBeNull();
    await fireEvent.press(screen.getByTestId(`gym-edit-${own.id}`));
    await fireEvent.changeText(screen.getByTestId("gym-name"), "Piwnica");
    await fireEvent.press(screen.getByTestId("gym-add-save"));
    expect(onChange).toHaveBeenLastCalledWith({ gymId: own.id, gymName: "Piwnica" });

    await fireEvent.press(screen.getByTestId("gym"));
    await fireEvent.changeText(screen.getByTestId("gym-search"), "piwnica");
    await fireEvent.press(screen.getByTestId(`gym-edit-${own.id}`));
    await fireEvent.press(screen.getByTestId("gym-delete"));
    await fireEvent.press(screen.getByTestId("confirm-yes"));
    expect(onChange).toHaveBeenLastCalledWith({ gymId: null, gymName: "" });
    expect(outboxOps(mockWorld.db).map((o) => o.type)).toEqual(["gym.create", "gym.update", "gym.delete"]);
  });

  it("shows a rejected save under the name field and clears it on typing (#208)", async () => {
    mockActionError = new Error("Podaj nazwę siłowni");
    await renderThemed(<GymField testID="gym" value={none} onChange={jest.fn()} />);
    await fireEvent.press(screen.getByTestId("gym"));
    await fireEvent.press(screen.getByTestId("gym-add"));
    await fireEvent.changeText(screen.getByTestId("gym-name"), "Nowa");
    await fireEvent.press(screen.getByTestId("gym-add-save"));
    mockActionError = null;
    expect(screen.getByText("Podaj nazwę siłowni")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("gym-name"), "Nowa 2");
    expect(screen.queryByText("Podaj nazwę siłowni")).toBeNull();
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

  describe("map and nearby (#250)", () => {
    const requestPermission = jest.mocked(Location.requestForegroundPermissionsAsync);
    const getPosition = jest.mocked(Location.getCurrentPositionAsync);
    const addGyms = () => {
      const far = createGym(mockWorld.ctx, { name: "Gdańsk" });
      const near = createGym(mockWorld.ctx, { name: "Mokotów" });
      mockWorld.db.update(gyms).set({ latitude: 54.352, longitude: 18.6466 }).where(eq(gyms.id, far.id)).run();
      mockWorld.db.update(gyms).set({ latitude: 52.1805, longitude: 21.0029 }).where(eq(gyms.id, near.id)).run();
      return { far, near };
    };
    beforeEach(() => {
      mockOnline = true;
      jest.clearAllMocks();
    });

    it("a marker picks the gym", async () => {
      const { near } = addGyms();
      const onChange = jest.fn();
      await renderThemed(<GymField testID="gym" value={none} onChange={onChange} />);
      await fireEvent.press(screen.getByTestId("gym"));
      await fireEvent.press(screen.getByTestId("gym-map-toggle"));
      await fireEvent.press(await screen.findByTestId(`marker-${near.id}`));
      expect(onChange).toHaveBeenCalledWith({ gymId: near.id, gymName: "Mokotów" });
    });

    it("lists the nearest gyms first after consent and opens the map", async () => {
      const { near } = addGyms();
      requestPermission.mockResolvedValue({ granted: true } as never);
      getPosition.mockResolvedValue({ coords: { latitude: 52.2297, longitude: 21.0122 } } as never);
      await renderThemed(<GymField testID="gym" value={none} onChange={jest.fn()} />);
      await fireEvent.press(screen.getByTestId("gym"));
      await fireEvent.press(screen.getByTestId("gym-nearby"));
      expect(await screen.findByText("5,5 km")).toBeOnTheScreen();
      expect(screen.getByText("284 km")).toBeOnTheScreen();
      expect(await screen.findByTestId(`marker-${near.id}`)).toBeOnTheScreen();
    });

    it("works without consent and without the internet", async () => {
      addGyms();
      mockOnline = false;
      requestPermission.mockResolvedValue({ granted: false } as never);
      await renderThemed(<GymField testID="gym" value={none} onChange={jest.fn()} />);
      await fireEvent.press(screen.getByTestId("gym"));
      await fireEvent.press(screen.getByTestId("gym-nearby"));
      expect(getPosition).not.toHaveBeenCalled();
      expect(screen.getByText(/Brak zgody na lokalizację/)).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId("gym-map-toggle"));
      expect(screen.getByText("Mapa wymaga internetu. Wyszukiwarka działa dalej.")).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByTestId("gym-search"), "mokotow");
      expect(screen.getByText("Mokotów")).toBeOnTheScreen();
    });
  });
});
