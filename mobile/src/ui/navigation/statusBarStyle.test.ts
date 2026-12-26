import { readFileSync } from "fs";
import { join } from "path";

const APP = join(__dirname, "../../../app");

// A native stack without `statusBarStyle` takes the clock's colour from the phone's mode: dark on dark in a dark theme.
it.each(["_layout.tsx", "(auth)/_layout.tsx", "(app)/_layout.tsx"])("%s gives the status bar the theme's colour", (file) => {
  const stacks = readFileSync(join(APP, file), "utf8").match(/<Stack screenOptions=\{\{[^\n]*/g);
  expect(stacks).toHaveLength(1);
  expect(stacks![0]).toContain('statusBarStyle: isDark ? "light" : "dark"');
});
