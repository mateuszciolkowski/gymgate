// Layout check in a real browser, for what jsdom cannot see: does a window cover the phone or the content of a screen.
// Builds a plan of 12 exercises through the UI and opens the set panel, on four phone sizes, one of them sideways.
// Then the computer layout (ADR 095) on three window sizes: names are readable and nothing runs past the edge.
// Needs the local stack: backend on :3000 with `npm run seed:local`, `npm run dev` here. Run: npm run test:layout
import { chromium } from "playwright";

const WEB = process.env.BASE_URL ?? "http://localhost:5173";
const API = process.env.API_URL ?? "http://localhost:3000";
for (const url of [WEB, API]) {
  if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) throw new Error("Only a local stack: this script writes data");
}
const SIZES = [[393, 852], [360, 640], [320, 568], [852, 393]];
const DESKTOP = [[1024, 768], [1280, 720], [1440, 900]];
const EXERCISES = 12;

const login = await fetch(`${API}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "test@gymgate.com", password: "Test1234!" }),
}).then((r) => r.json());
if (!login.data?.token) throw new Error("No local test account: run `npm run seed:local` in backend/");
const api = (method, path, body) =>
  fetch(`${API}${path}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${login.data.token}` }, body: body && JSON.stringify(body) }).then((r) => r.json());

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${ok ? "" : ` ${JSON.stringify(detail)}`}`);
};

const browser = await chromium.launch();
/** Signs in once; the other sizes reuse the session (login is rate limited). */
let session;
async function open(width, height, phone = true) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, serviceWorkers: "block", storageState: session });
  const page = await ctx.newPage();
  await page.goto(WEB);
  if (!session) {
    await page.locator("input[type=email]").fill("test@gymgate.com");
    await page.locator("input[type=password]").fill("Test1234!");
    await page.keyboard.press("Enter");
    await page.getByRole("navigation").waitFor();
    session = await ctx.storageState();
  }
  await page.getByRole("navigation").first().waitFor();
  await page.waitForTimeout(1000);
  return page;
}

async function planPicker(page, size) {
  const [, height] = size;
  await page.getByRole("navigation").getByRole("button", { name: "Plany" }).tap();
  await page.getByRole("button", { name: "+ Nowy plan" }).tap();
  await page.getByRole("dialog").locator("input").fill("Układ");
  await page.getByRole("dialog").getByRole("button", { name: "Utwórz" }).tap();
  await page.getByRole("button", { name: "+ Dodaj dzień" }).tap();
  const tops = [];
  for (let n = 0; n < EXERCISES; n++) {
    await page.getByRole("button", { name: "Dodaj ćwiczenie", exact: true }).tap();
    const box = await page.getByRole("dialog", { name: "Wybierz ćwiczenie" }).boundingBox();
    tops.push(Math.round(box.y));
    if (Math.round(box.y + box.height) !== height || box.y < 0) check(`${size}: picker over ${n} exercises fills the screen`, false, box);
    // A tap, so Playwright itself checks that nothing covers the card.
    await page.getByTestId("exercise-picker-list").locator("[role=button]").nth(n % 3).tap({ position: { x: 30, y: 20 } });
    await page.getByTestId("exercise-picker").waitFor({ state: "detached" });
  }
  check(`${size}: picker stays put while the plan grows to ${EXERCISES}`, new Set(tops).size === 1, tops);
  const over = await page.evaluate(() => [...document.querySelectorAll("main button")].filter((b) => b.getBoundingClientRect().right > innerWidth).map((b) => b.textContent));
  check(`${size}: no button past the right edge`, over.length === 0, over);
}

async function setPanel(page, size) {
  await page.getByRole("navigation").getByRole("button", { name: /Wróć/ }).tap();
  await page.getByRole("button", { name: /Wpisz (inny )?wynik/ }).last().tap();
  await page.waitForTimeout(600);
  const m = await page.evaluate(() => {
    const panel = document.querySelector("[data-testid=set-panel]");
    const r = panel.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, inner: panel.clientHeight, content: panel.scrollHeight, app: document.querySelector("main").parentElement.scrollTop };
  });
  check(`${size}: set panel fits whole at the bottom`, m.top >= 0 && Math.round(m.bottom) === size[1] && m.content <= m.inner && m.app === 0, m);
}

async function desktop(page, size) {
  const go = (name) => page.locator("aside").first().getByRole("button", { name, exact: true }).click();
  const wide = async (what) => {
    const m = await page.evaluate(() => ({ main: document.querySelector("main").scrollWidth - document.querySelector("main").clientWidth, page: document.documentElement.scrollWidth - innerWidth }));
    check(`${size}: ${what} fits the width`, m.main <= 0 && m.page <= 0, m);
  };
  for (const name of ["Start", "Historia", "Statystyki", "Ćwiczenia", "Plany"]) {
    await go(name);
    await page.waitForTimeout(400);
    await wide(name);
  }
  await page.getByRole("button", { name: "+ Nowy plan" }).click();
  await page.getByRole("dialog").locator("input").fill("Układ na komputerze");
  await page.getByRole("dialog").getByRole("button", { name: "Utwórz" }).click();
  const library = page.getByTestId("plan-library").getByRole("button", { name: /^Dodaj:/ });
  for (let n = 0; n < EXERCISES; n++) await library.nth(n % 5).click();
  await wide("the planner");
  // Names were squeezed to nothing between the buttons at 1024 px.
  const names = await page.evaluate(() => [...document.querySelectorAll("[data-testid=workspace-items] p.font-barlow")].map((p) => ({ width: Math.round(p.parentElement.clientWidth), cut: p.scrollHeight > p.clientHeight + 1 })));
  check(`${size}: ${EXERCISES} exercise names in the planner are readable`, names.length === EXERCISES && names.every((n) => n.width >= 180 && !n.cut), names);
}

try {
  const active = (await api("GET", "/api/workouts/active")).data;
  if (!active?.activeWorkoutId) {
    const { data } = await api("POST", "/api/workouts", { workoutName: "Układ" });
    const { data: exercises } = await api("GET", "/api/exercises");
    for (const e of exercises.slice(0, 6)) await api("POST", `/api/workouts/${data.id}/exercises`, { exerciseId: e.id });
  }
  for (const size of SIZES) {
    const page = await open(...size);
    page.setDefaultTimeout(5000);
    await planPicker(page, size);
    await page.reload();
    await page.waitForTimeout(1000);
    await setPanel(page, size);
    await page.context().close();
  }
  for (const size of DESKTOP) {
    const page = await open(...size, false);
    page.setDefaultTimeout(5000);
    await desktop(page, size);
    await page.context().close();
  }
} finally {
  await browser.close();
}
console.log(failed ? `${failed} failed` : "Layout OK");
process.exit(failed ? 1 : 0);
