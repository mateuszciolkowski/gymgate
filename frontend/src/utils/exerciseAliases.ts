import { normalize } from "./fuzzyMatch";

/**
 * Other names people type for an exercise (#497): gym shorthand ("rdl", "ohp"), English names and older Polish ones.
 * A rule applies when the exercise's name has all of its word starts (`all`) and none of `not`, so the user's own
 * exercises get the names too. The same file is in both clients; fixture `shared/parity/exerciseSearch.json`.
 */
const RULES: ReadonlyArray<{ all: string[]; not?: string[]; aliases: string }> = [
  { all: ["martwy", "ciag"], aliases: "deadlift mc" },
  { all: ["martwy", "ciag", "rumun"], aliases: "rdl romanian" },
  { all: ["martwy", "ciag", "klas"], aliases: "dl conventional" },
  { all: ["przysiad"], aliases: "squat siad siady" },
  { all: ["przysiad", "sztang"], not: ["przod"], aliases: "back" },
  { all: ["bulgar"], aliases: "bss split" },
  { all: ["hack"], aliases: "squat hak przysiad" },
  { all: ["wykrok"], aliases: "lunge lunges zakroki wypady" },
  { all: ["step", "up"], aliases: "stepup wejscia skrzynia" },
  { all: ["wypychanie", "nog"], aliases: "leg press" },
  { all: ["lydek"], aliases: "calf raise" },
  { all: ["wspiecia", "palce"], aliases: "calf raise lydki" },
  { all: ["prostowanie", "nog"], aliases: "leg extension wyprosty czworki" },
  { all: ["uginanie", "nog"], aliases: "leg curl hamstring dwojki" },
  { all: ["odwodzenie", "nog"], aliases: "hip abduction abduktor" },
  { all: ["przywodzenie", "nog"], aliases: "hip adduction adduktor" },
  { all: ["hip", "thrust"], aliases: "ht wznosy bioder" },
  { all: ["glute", "bridge"], aliases: "mostek biodrowy wznosy bioder" },
  { all: ["good", "morning"], aliases: "dzien dobry sklony" },
  { all: ["wznosy", "tulowia"], aliases: "back extension hyperextension prostowniki" },
  { all: ["wyciskanie", "sztang", "lawce"], aliases: "bench press bp" },
  { all: ["wyciskanie", "hantl", "lawce"], not: ["francuskie"], aliases: "dumbbell bench press db" },
  { all: ["wyciskanie", "skosnej"], not: ["francuskie", "dol"], aliases: "incline" },
  { all: ["wyciskanie", "dol"], aliases: "decline bench press" },
  { all: ["wyciskanie", "maszynie"], aliases: "chest press machine" },
  { all: ["wyciskanie", "nad", "glowe"], not: ["francuskie"], aliases: "ohp overhead shoulder military press zolnierskie" },
  { all: ["francuskie"], aliases: "skullcrusher skull crusher french press triceps extension" },
  { all: ["prostowanie", "rami"], aliases: "triceps pushdown extension" },
  { all: ["wyprosty", "ramion"], aliases: "triceps overhead extension" },
  { all: ["rozpietki"], aliases: "fly flyes" },
  { all: ["rozpietki", "maszynie"], not: ["odwrotne"], aliases: "butterfly pec deck" },
  { all: ["rozpietki", "odwrotne"], aliases: "reverse rear delt" },
  { all: ["krzyzowanie", "linek"], aliases: "cable crossover fly brama" },
  { all: ["pompki"], aliases: "push up pushup" },
  { all: ["pompki", "diament"], aliases: "diamond" },
  { all: ["dipy"], aliases: "dips pompki poreczach" },
  { all: ["podcia"], aliases: "pull up pullup drazek" },
  { all: ["podcia", "podchwyt"], aliases: "chin chinup" },
  { all: ["sciaganie"], aliases: "lat pulldown pull down" },
  { all: ["wioslowanie"], aliases: "row rowing" },
  { all: ["wioslowanie", "hantl"], aliases: "dumbbell db" },
  { all: ["wioslowanie", "focze"], aliases: "seal chest supported" },
  { all: ["wioslowanie", "wyciagu"], aliases: "cable seated" },
  { all: ["unoszenie", "bokiem"], aliases: "lateral side raise wznosy" },
  { all: ["unoszenie", "opadzie"], aliases: "rear delt raise wznosy" },
  { all: ["unoszenie", "przod"], aliases: "front raise wznosy" },
  { all: ["odwodzenie", "bark"], aliases: "rear delt fly" },
  { all: ["face", "pull"], aliases: "facepull przyciaganie liny twarzy" },
  { all: ["wznosy", "barkow"], aliases: "shrugs szrugsy kaptury" },
  { all: ["uginanie"], not: ["nog", "nadgarst"], aliases: "biceps curl curls" },
  { all: ["bayesian"], aliases: "biceps cable uginanie" },
  { all: ["uginanie", "mlot"], aliases: "hammer" },
  { all: ["uginanie", "modlitewnik"], aliases: "preacher scott" },
  { all: ["zwijanie", "nadgarst"], aliases: "wrist curl" },
  { all: ["farmer"], aliases: "carry spacer farmera" },
  { all: ["pullover"], aliases: "przenoszenie hantla" },
  { all: ["plank"], aliases: "deska" },
  { all: ["plank", "bocz"], aliases: "side" },
  { all: ["unoszenie", "nog", "zwis"], aliases: "hanging leg raise" },
  { all: ["spiecia", "brzuch"], aliases: "crunch crunches brzuszki allahy" },
  { all: ["nozyce"], aliases: "flutter kicks scissors" },
  { all: ["dead", "bug"], aliases: "martwy robak" },
];

const words = (text: string) => normalize(text).split(/[^a-z0-9]+/).filter(Boolean);

const cache = new Map<string, string[]>();

/** The other names' words of an exercise; empty when no rule fits. */
export function exerciseAliases(name: string): string[] {
  let found = cache.get(name);
  if (!found) {
    const own = words(name);
    const has = (start: string) => own.some((w) => w.startsWith(start));
    found = RULES.filter((r) => r.all.every(has) && !r.not?.some(has)).flatMap((r) => r.aliases.split(" "));
    cache.set(name, found);
  }
  return found;
}

/** A muscle asked for alone is no name: the list then goes by primary and secondary muscles. */
const isMuscle = (q: string) => ["biceps", "triceps"].some((m) => m.startsWith(q));

/** Every word of the query is in the name or starts one of the other names, and at least one is such a name ("rdl", "rdl hantle"). */
export function aliasMatch(name: string, query: string): boolean {
  const asked = words(query);
  if (asked.length === 0) return false;
  const aliases = exerciseAliases(name);
  const own = words(name);
  const byAlias = (q: string) => q.length > 1 && aliases.some((a) => a.startsWith(q));
  return asked.some((q) => byAlias(q) && !isMuscle(q)) && asked.every((q) => byAlias(q) || own.some((w) => w.includes(q)));
}
