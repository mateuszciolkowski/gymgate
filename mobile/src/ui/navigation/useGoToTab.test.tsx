import { router, Stack, Tabs, usePreventRemove, type Href } from "expo-router";
import { renderRouter, screen } from "expo-router/testing-library";
import { act, fireEvent } from "@testing-library/react-native";
import { Text } from "react-native";
import { useGoToTab } from "./useGoToTab";

/** On the real router: what a tab in the bar does to a screen that lies above the tabs. */
const asked = jest.fn();

function Layout() {
  const goToTab = useGoToTab();
  return (
    <>
      <Stack />
      <Text onPress={() => goToTab("home")}>Pasek: Start</Text>
      <Text onPress={() => goToTab("plans")}>Pasek: Plany</Text>
    </>
  );
}
function Form() {
  usePreventRemove(true, ({ data }) => asked(data.action.type));
  return <Text>Formularz</Text>;
}
const Plain = () => <Text>Zwykły ekran</Text>;

const start = () =>
  renderRouter(
    {
      _layout: () => <Stack />,
      "(app)/_layout": Layout,
      "(app)/(tabs)/_layout": () => (
        <Tabs>
          <Tabs.Screen name="home" />
          <Tabs.Screen name="plans" />
        </Tabs>
      ),
      "(app)/(tabs)/home": () => <Text>Start</Text>,
      "(app)/(tabs)/plans": () => <Text>Plany</Text>,
      "(app)/form": Form,
      "(app)/plain": Plain,
    },
    { initialUrl: "/home" },
  );
beforeEach(() => jest.clearAllMocks());

it("asks a screen with unsaved input before leaving it", async () => {
  await start();
  await act(async () => router.push("/form" as Href));
  await fireEvent.press(screen.getByText("Pasek: Plany"));
  expect(asked).toHaveBeenCalledTimes(1);
  expect(["GO_BACK", "POP"]).not.toContain(asked.mock.calls[0]![0]); // a guard tells "one view back" by these two
  expect(screen).toHavePathname("/form");
});

it("closes the screens above the tabs instead of stacking new tabs on them", async () => {
  await start();
  await act(async () => router.push("/plain" as Href));
  await fireEvent.press(screen.getByText("Pasek: Plany"));
  expect(screen).toHavePathname("/plans");
  expect(screen.queryByText("Zwykły ekran", { includeHiddenElements: true })).toBeNull();
});

it("switches between tabs as before", async () => {
  await start();
  await fireEvent.press(screen.getByText("Pasek: Plany"));
  expect(screen).toHavePathname("/plans");
  await fireEvent.press(screen.getByText("Pasek: Start"));
  expect(screen).toHavePathname("/home");
});
