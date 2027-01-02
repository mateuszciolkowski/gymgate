import { normalize } from "./fuzzyMatch";

/** What people at the gym call a body part → the name of its muscle group. */
const PART_SLANG: Record<string, string> = { klata: "klatka", klate: "klatka", plery: "plecy", bary: "barki", bic: "biceps", bicek: "biceps", tric: "triceps", tricek: "triceps", dupa: "posladki", tylek: "posladki", pupa: "posladki" };

/** The query with slang names of body parts put right: "klata" → "klatka". */
export const withoutSlang = (query: string): string => query.split(/\s+/).map((w) => PART_SLANG[normalize(w)] ?? w).join(" ");

/**
 * Other names people type for an exercise (#497): gym shorthand ("rdl", "ohp"), English names and older Polish ones.
 * A rule applies when the exercise's name has all of its word starts (`all`) and none of `not`, so the user's own
 * exercises get the names too. Only names of the same exercise, never of a similar one (owner): "rdl" is not the single-leg deadlift. The same file is in both clients; fixture `shared/parity/exerciseSearch.json`.
 */
const RULES: ReadonlyArray<{ all: string[]; not?: string[]; aliases: string }> = [
  { all: ["martwy", "ciag"], aliases: "deadlift mc" },
  { all: ["martwy", "ciag", "rumun"], aliases: "rdl romanian rumun" },
  { all: ["martwy", "ciag", "klas"], aliases: "dl conventional" },
  { all: ["przysiad"], aliases: "squat siad siady" },
  { all: ["przysiad", "sztang"], not: ["przod"], aliases: "back" },
  { all: ["bulgar"], aliases: "bss split squat jednonoz zakroczny" },
  { all: ["hack"], aliases: "squat hak przysiad" },
  { all: ["wykrok"], aliases: "lunge lunges wypady" },
  { all: ["step", "up"], aliases: "stepup wejscia wchodzenie skrzynia lawke podest" },
  { all: ["wypychanie", "nog"], aliases: "leg press prasa wyciskanie" },
  { all: ["lydek"], aliases: "calf raise" },
  { all: ["wspiecia", "palce"], aliases: "calf raise lydki" },
  { all: ["prostowanie", "nog"], aliases: "leg extension wyprosty czworki" },
  { all: ["uginanie", "nog"], aliases: "leg curl hamstring dwojki" },
  { all: ["odwodzenie", "nog"], aliases: "hip abduction abduktor" },
  { all: ["przywodzenie", "nog"], aliases: "hip adduction adduktor" },
  { all: ["hip", "thrust"], aliases: "ht wznosy unoszenie wypychanie bioder" },
  { all: ["glute", "bridge"], aliases: "mostek biodrowy wznosy unoszenie bioder" },
  { all: ["good", "morning"], aliases: "dzien dobry sklony" },
  { all: ["wznosy", "tulowia"], aliases: "back extension hyperextension hiperekstensja prostowniki grzbietu lawka" },
  { all: ["wyciskanie", "sztang", "lawce"], aliases: "bench press bp" },
  { all: ["wyciskanie", "hantl", "lawce"], not: ["francuskie"], aliases: "dumbbell bench press db" },
  { all: ["wyciskanie", "skosnej"], not: ["francuskie", "dol"], aliases: "incline" },
  { all: ["wyciskanie", "dol"], aliases: "decline press" },
  { all: ["wyciskanie", "maszynie"], not: ["glowe"], aliases: "chest press" },
  { all: ["wyciskanie", "nad", "glowe"], not: ["francuskie"], aliases: "overhead shoulder press barki" },
  { all: ["wyciskanie", "nad", "glowe", "sztang"], not: ["francuskie"], aliases: "ohp military zolnierskie" },
  { all: ["francuskie"], aliases: "french press triceps extension" },
  { all: ["francuskie"], not: ["glowe"], aliases: "skullcrusher skull crusher" },
  { all: ["prostowanie", "rami"], aliases: "triceps pushdown extension" },
  { all: ["wyprosty", "ramion"], aliases: "triceps overhead extension" },
  { all: ["rozpietki"], aliases: "fly flyes" },
  { all: ["rozpietki", "maszynie"], not: ["odwrotne"], aliases: "butterfly pec deck" },
  { all: ["rozpietki", "odwrotne"], aliases: "reverse rear delt" },
  { all: ["krzyzowanie", "linek"], aliases: "cable crossover fly brama bramie rozpietki" },
  { all: ["pompki"], aliases: "push up pushup" },
  { all: ["pompki", "diament"], aliases: "diamond" },
  { all: ["dipy"], aliases: "dips dip" },
  { all: ["podcia"], aliases: "pull up pullup drazek" },
  { all: ["podcia", "podchwyt"], aliases: "chin chinup" },
  { all: ["sciaganie"], aliases: "lat pulldown pull down" },
  { all: ["wioslowanie"], aliases: "row rowing" },
  { all: ["wioslowanie", "hantl"], not: ["focze"], aliases: "jednoracz one arm" },
  { all: ["wioslowanie", "focze"], aliases: "seal chest supported" },
  { all: ["wioslowanie", "wyciagu"], aliases: "cable seated" },
  { all: ["unoszenie", "bokiem"], aliases: "lateral side raise wznosy" },
  { all: ["unoszenie", "opadzie"], aliases: "rear delt raise wznosy" },
  { all: ["unoszenie", "przod"], aliases: "front raise wznosy" },
  { all: ["odwodzenie", "bark"], aliases: "rear delt fly cable tylny akton rozpietki" },
  { all: ["face", "pull"], aliases: "facepull przyciaganie liny twarzy" },
  { all: ["wznosy", "barkow"], aliases: "shrugs szrugsy kaptury" },
  { all: ["uginanie"], not: ["nog", "nadgarst"], aliases: "biceps curl curls" },
  { all: ["bayesian"], aliases: "biceps cable uginanie" },
  { all: ["uginanie", "mlot"], aliases: "hammer" },
  { all: ["uginanie", "modlitewnik"], aliases: "preacher scott" },
  { all: ["zwijanie", "nadgarst"], aliases: "wrist curl" },
  { all: ["farmer"], aliases: "carry spacer farmera" },
  { all: ["pullover"], aliases: "przenoszenie hantla" },
  { all: ["plank"], aliases: "deska podpor" },
  { all: ["plank", "bocz"], aliases: "side" },
  { all: ["unoszenie", "nog"], aliases: "leg raise wznosy" },
  { all: ["spiecia", "brzuch"], aliases: "crunch crunches brzuszki" },
  { all: ["nozyce"], aliases: "flutter kicks scissors" },
  { all: ["dead", "bug"], aliases: "deadbug martwy robak" },
  // The rest of the built-in exercises: every one has other names (list `tags` in the fixture).
  { all: ["martwy", "ciag", "jednonoz"], aliases: "single leg sl jednej nodze" },
  { all: ["martwy", "ciag", "sumo"], aliases: "szeroko" },
  { all: ["przysiad", "sumo"], aliases: "plie szeroko" },
  { all: ["smith"], aliases: "smitha" },
  { all: ["kickback", "wyciag"], aliases: "glute odwodzenie nogi tyl" },
  { all: ["nordic"], aliases: "nordyckie uginanie nog hamstring curl nhc" },
  { all: ["wypychanie", "lydek"], aliases: "press wspiecia palce" },
  { all: ["wspiecia", "siedzac"], aliases: "seated soleus plaszczkowaty" },
  { all: ["wspiecia", "stojac"], aliases: "standing" },
  { all: ["uginanie", "nog", "lezac"], aliases: "lying" },
  { all: ["uginanie", "nog", "siedzac"], aliases: "seated" },
  { all: ["wyciskanie", "wasko"], aliases: "cgbp close grip triceps waski chwyt" },
  { all: ["francuskie", "glowe"], aliases: "overhead" },
  { all: ["prostowanie", "lin"], aliases: "rope sznur" },
  { all: ["prostowanie", "odwrotnym"], aliases: "reverse grip podchwyt" },
  { all: ["prostowanie", "jednoracz"], aliases: "single one arm" },
  { all: ["peck"], aliases: "pec deck fly butterfly rozpietki maszynie" },
  { all: ["rozpietki", "skosnej"], aliases: "incline" },
  { all: ["rozpietki", "odwrotne"], aliases: "tyl barku" },
  { all: ["pompki", "klas"], aliases: "standard" },
  { all: ["podcia", "nachwyt"], aliases: "overhand szeroko" },
  { all: ["podcia", "maszynie"], aliases: "assisted wspomagane gravitron" },
  { all: ["podcia", "gum"], aliases: "assisted band wspomagane" },
  { all: ["sciaganie", "waskim"], aliases: "close grip neutralny" },
  { all: ["sciaganie", "drazka"], not: ["waskim"], aliases: "cable szeroko" },
  { all: ["wioslowanie", "sztang"], aliases: "bent over opadzie yates" },
  { all: ["wioslowanie", "bar"], aliases: "tbar" },
  { all: ["wioslowanie", "bar"], not: ["podparciem"], aliases: "polsztanga koncem sztangi landmine" },
  { all: ["wioslowanie", "maszynie"], aliases: "seated" },
  { all: ["wioslowanie", "podparciem"], aliases: "chest supported" },
  { all: ["unoszenie", "opadzie"], aliases: "bent over tyl barku reverse fly odwrotne rozpietki" },
  { all: ["uginanie", "sztang"], aliases: "barbell ez bar lamana" },
  { all: ["uginanie", "hantl", "skosnej"], aliases: "incline" },
  { all: ["uginanie", "naprzemiennie"], aliases: "alternating supinacja" },
  { all: ["uginanie", "mlot"], aliases: "mlotki neutralny" },
  { all: ["brzuszki"], not: ["dol"], aliases: "crunch crunches spiecia" },
  { all: ["brzuszki"], not: ["odwrotne"], aliases: "sit up situp" },
  { all: ["brzuszki", "odwrotne"], aliases: "reverse odwrocone unoszenie bioder" },
  { all: ["brzuszki", "dol"], aliases: "decline" },
  { all: ["spiecia", "wyciag"], aliases: "allahy cable modlitwa kleczac" },
  { all: ["spiecia", "maszynie"], aliases: "machine ab" },
  { all: ["rowerek"], aliases: "bicycle crunch brzuszki rowerowe" },
  { all: ["scyzoryk"], aliases: "v-up vup jackknife" },
  { all: ["rollout"], aliases: "ab wheel roller rolka kolko wyjazdy walek" },
  { all: ["russian"], aliases: "rosyjski twist skrety tulowia rosyjskie" },
  { all: ["skrety", "tulowia"], aliases: "woodchopper wood chop drwal rabanie cable twist" },
  { all: ["sklony", "boczne"], aliases: "side bend skosy brzucha dumbbell" },
  { all: ["pallof"], aliases: "paloff antyrotacja anti rotation" },
  { all: ["unoszenie", "kolan"], aliases: "knee raise wznosy przyciaganie" },
  { all: ["unoszenie", "podporze"], aliases: "captains captain chair kapitanskie krzeslo porecze vkr" },
  { all: ["unoszenie", "zwis"], aliases: "hanging drazek" },
  { all: ["unoszenie", "nog", "lezac"], aliases: "lying" },
  { all: ["hollow"], aliases: "lodka" },
  { all: ["plank", "bocz"], aliases: "deska bokiem" },
  { all: ["sztang"], aliases: "barbell bb" },
  { all: ["hantl"], aliases: "dumbbell dumbbells db" },
  { all: ["maszynie"], aliases: "machine" },
  { all: ["wyciag"], aliases: "cable" },
  { all: ["bulgar"], aliases: "bulgarian" },
  { all: ["wioslowanie", "skosnej"], aliases: "incline" },
  { all: ["wioslowanie", "sztang"], aliases: "underhand podchwytem" },
  { all: ["nozyce"], aliases: "leg" },
  { all: ["zwijanie", "nadgarst"], aliases: "curls przedramiona" },
  { all: ["wyciskanie", "glowe", "maszynie"], aliases: "seated" },
  { all: ["rozpietki", "plaskiej"], aliases: "flat bench" },
  { all: ["rozpietki", "maszynie"], not: ["odwrotne"], aliases: "chest" },
  { all: ["pompki"], aliases: "ups pushups" },
  { all: ["podcia"], aliases: "ups pullups" },
  { all: ["podcia", "podchwyt"], aliases: "chinups" },
  { all: ["uginanie", "siedzac"], aliases: "seated" },
  { all: ["uginanie", "dolnym"], aliases: "low" },
  { all: ["farmer"], aliases: "farmers" },
  { all: ["odwodzenie", "jednoracz"], aliases: "single one arm" },
  { all: ["dipy", "poreczach"], aliases: "parallel bar pompki" },
  // More English names (list `moreTags` in the fixture); plurals need no entry, see `aliasMatch`.
  { all: ["bayesian"], aliases: "behind the back" },
  { all: ["brzuszki"], not: ["odwrotne"], aliases: "ups" },
  { all: ["brzuszki", "dol"], aliases: "crunch" },
  { all: ["dipy", "poreczach"], aliases: "chest triceps" },
  { all: ["dipy", "maszynie"], aliases: "assisted" },
  { all: ["farmer"], aliases: "farmer carries loaded walk" },
  { all: ["face", "pull"], aliases: "cable" },
  { all: ["glute", "bridge"], aliases: "hip raise" },
  { all: ["hip", "thrust"], aliases: "thruster" },
  { all: ["hollow"], aliases: "body hold" },
  { all: ["krzyzowanie", "linek"], aliases: "flyes chest" },
  { all: ["martwy", "ciag", "jednonoz"], aliases: "one" },
  { all: ["nordic"], aliases: "ham" },
  { all: ["nozyce"], aliases: "scissor" },
  { all: ["odwodzenie", "nog"], aliases: "abductor" },
  { all: ["przywodzenie", "nog"], aliases: "adductor" },
  { all: ["peck"], aliases: "chest machine" },
  { all: ["plank"], not: ["bocz", "side"], aliases: "front forearm" },
  { all: ["plank", "side"], aliases: "boczny boczna bocznie" },
  { all: ["podcia", "nachwyt"], aliases: "wide grip pronated" },
  { all: ["podcia", "podchwyt"], aliases: "underhand supinated" },
  { all: ["podcia", "gum"], aliases: "banded" },
  { all: ["pompki", "diament"], aliases: "close grip" },
  { all: ["pompki", "klas"], aliases: "press" },
  { all: ["prostowanie", "nog"], aliases: "quad" },
  { all: ["prostowanie", "rami"], aliases: "pressdown" },
  { all: ["prostowanie", "odwrotnym"], aliases: "underhand" },
  { all: ["bulgar"], aliases: "rear foot elevated rfess" },
  { all: ["rollout"], aliases: "kneeling" },
  { all: ["rozpietki"], not: ["odwrotne"], aliases: "chest" },
  { all: ["rozpietki", "maszynie"], not: ["odwrotne"], aliases: "pec" },
  { all: ["rozpietki", "odwrotne"], aliases: "pec deck" },
  { all: ["scyzoryk"], aliases: "jack knife ups jackknives" },
  { all: ["spiecia", "wyciag"], aliases: "kneeling" },
  { all: ["step", "up"], aliases: "box dumbbell ups" },
  { all: ["uginanie", "naprzemiennie"], aliases: "alternate" },
  { all: ["uginanie", "nog", "lezac"], aliases: "prone" },
  { all: ["unoszenie", "bokiem"], aliases: "laterals" },
  { all: ["unoszenie", "opadzie"], aliases: "flyes" },
  { all: ["unoszenie", "kolan", "podporze"], aliases: "vertical" },
  { all: ["wioslowanie", "hantl"], not: ["focze"], aliases: "single" },
  { all: ["wioslowanie", "wyciagu", "dolnym"], aliases: "low" },
  { all: ["francuskie"], not: ["glowe"], aliases: "lying skullcrushers" },
  { all: ["wyciskanie", "hantl", "plaskiej"], aliases: "flat" },
  { all: ["wyciskanie", "sztang", "plaskiej"], not: ["wasko"], aliases: "flat" },
  { all: ["wyciskanie", "wasko"], aliases: "narrow" },
  { all: ["wyciskanie", "nad", "glowe", "sztang"], not: ["francuskie"], aliases: "standing" },
  { all: ["wypychanie", "nog"], aliases: "machine" },
  { all: ["lawce", "rzymskiej"], aliases: "roman chair" },
  { all: ["zwijanie", "nadgarst"], aliases: "forearm" },
  { all: ["sciaganie", "drazka"], not: ["waskim"], aliases: "wide grip" },
  { all: ["sciaganie", "waskim"], aliases: "narrow" },
  // The Polish names of ADR 131 and the exercises added with them.
  { all: ["plank", "side"], aliases: "bokiem" },
  { all: ["hollow"], aliases: "na plecach" },
  { all: ["mountain", "climb"], aliases: "climbing wspinaczka gorska w podporze bieg biegi" },
  { all: ["superman"], aliases: "hold" },
  { all: ["wall", "sit"], aliases: "krzeselko krzeslo przy scianie" },
  { all: ["krzesel", "scian"], aliases: "wall sit" },
  { all: ["dead", "hang"], aliases: "dead hang deadhang bar zwis wiszenie na drazku" },
  { all: ["zwis", "drazku"], not: ["unoszenie", "podcia"], aliases: "dead hang deadhang bar wiszenie" },
];

const words = (text: string) => normalize(text).split(/[^a-z0-9]+/).filter(Boolean);

const cache = new Map<string, string[]>();

/** The other names' words of an exercise; empty when no rule fits. */
export function exerciseAliases(name: string): string[] {
  let found = cache.get(name);
  if (!found) {
    const own = words(name);
    const has = (start: string) => own.some((w) => w.startsWith(start));
    found = RULES.filter((r) => r.all.every(has) && !r.not?.some(has)).flatMap((r) => words(r.aliases));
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
  // An English plural is the same name: "leg raises", "bench presses".
  const plural = (q: string, of: string[]) => of.some((w) => w.length > 2 && (q === `${w}s` || q === `${w}es`));
  // One letter only as a whole word: "v up".
  const byAlias = (q: string) => (q.length > 1 ? aliases.some((a) => a.startsWith(q)) || plural(q, [...aliases, ...own]) : aliases.includes(q));
  return asked.some((q) => byAlias(q) && !isMuscle(q)) && asked.every((q) => byAlias(q) || own.some((w) => w.includes(q)));
}
