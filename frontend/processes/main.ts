import NavigatedViewer from 'bpmn-js/lib/NavigatedViewer';
import 'bpmn-js/dist/assets/diagram-js.css';
import 'bpmn-js/dist/assets/bpmn-js.css';

// Every <process-id>/diagrams/<lang>/<name>.bpmn of the folder `make processes-view` points at
// (docs/processes). Eager: the files are small, and the list needs each diagram's title up front.
const sources = import.meta.glob<string>('@processes/*/diagrams/*/*.bpmn', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const LANGS = ['pl', 'en'] as const;
type Lang = (typeof LANGS)[number];
// A diagram is `<process-id>/<name>`; it has one file per language.
const files = new Map<string, string>();
for (const [path, xml] of Object.entries(sources)) {
  const [process, , lang, file] = path.split('/').slice(-4);
  files.set(`${lang}/${process}/${file!.replace(/\.bpmn$/, '')}`, xml);
}
const diagrams = [...new Set([...files.keys()].map((key) => key.slice(key.indexOf('/') + 1)))];
const TEXT: Record<Lang, { overview: string; suffix: RegExp }> = {
  pl: { overview: 'Przegląd całego procesu', suffix: /\s*—\s*przegląd$/ },
  en: { overview: 'Overview of the whole process', suffix: /\s*—\s*overview$/ },
};

// The diagram's title in the file's language: the name of its pool (participant).
function title(xml: string): string | undefined {
  return new DOMParser()
    .parseFromString(xml, 'application/xml')
    .getElementsByTagNameNS('http://www.omg.org/spec/BPMN/20100524/MODEL', 'participant')[0]
    ?.getAttribute('name')
    ?.trim();
}

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} is missing from index.html`);
  return found as T;
}

const select = element<HTMLSelectElement>('file');
const langSelect = element<HTMLSelectElement>('lang');
const lang = (): Lang => (langSelect.value === 'en' ? 'en' : 'pl');
const xmlOf = (name: string): string | undefined => files.get(`${lang()}/${name}`);
const svgLink = element<HTMLAnchorElement>('svg');
const message = element('message');
const viewer = new NavigatedViewer({ container: element('canvas') });

async function show(name: string): Promise<void> {
  const xml = xmlOf(name);
  if (xml === undefined) {
    message.textContent = `${name}: no ${lang()} version — run make processes-build`;
    return;
  }
  message.textContent = '';
  URL.revokeObjectURL(svgLink.href);
  svgLink.removeAttribute('href');
  try {
    await viewer.importXML(xml);
    viewer.get<{ zoom(level: 'fit-viewport'): void }>('canvas').zoom('fit-viewport');
    const { svg } = await viewer.saveSVG();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    svgLink.href = url;
    svgLink.download = `${name.split('/').pop()!}-${lang()}.svg`;
    element<HTMLImageElement>('print-image').src = url;
    element('print-title').textContent = title(xml) ?? name;
    document.title = title(xml) ?? name;
    location.hash = `${lang()}/${name}`;
  } catch (error) {
    // A .bpmn without layout (no BPMNDiagram) lands here; ours are built with layout by
    // `make processes-build`.
    message.textContent = `${name}: ${error instanceof Error ? error.message : String(error)}`;
  }
}

// One group per process, named after its overview; the overview first, then the others by
// title, all in the chosen language.
const OVERVIEW = /\/overview$/;
function fillList(): void {
  const chosen = select.value;
  const text = TEXT[lang()];
  const titleOf = (name: string) => {
    const xml = xmlOf(name);
    return xml === undefined ? undefined : title(xml);
  };
  const groups = new Map<string, string[]>();
  for (const name of diagrams) {
    const process = name.split('/')[0]!;
    groups.set(process, [...(groups.get(process) ?? []), name]);
  }
  select.replaceChildren();
  for (const [process, names] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    const overview = names.find((name) => OVERVIEW.test(name));
    const group = document.createElement('optgroup');
    group.label = (overview && titleOf(overview)?.replace(text.suffix, '')) || process;
    const label = (name: string) => (OVERVIEW.test(name) ? text.overview : (titleOf(name) ?? name));
    names.sort(
      (a, b) =>
        Number(OVERVIEW.test(b)) - Number(OVERVIEW.test(a)) ||
        label(a).localeCompare(label(b), lang()),
    );
    for (const name of names) group.append(new Option(label(name), name));
    select.append(group);
  }
  if (diagrams.includes(chosen)) select.value = chosen;
}

select.addEventListener('change', () => void show(select.value));
langSelect.addEventListener('change', () => {
  document.documentElement.lang = lang();
  fillList();
  void show(select.value);
});
element('pdf').addEventListener('click', () => window.print());

if (diagrams.length === 0) {
  message.textContent = 'No <process-id>/diagrams/<lang>/*.bpmn found.';
} else {
  // The link of a diagram: #<lang>/<process-id>/<name>.
  const [hashLang, ...rest] = decodeURIComponent(location.hash.slice(1)).split('/');
  if (LANGS.includes(hashLang as Lang)) langSelect.value = hashLang!;
  document.documentElement.lang = lang();
  fillList();
  if (diagrams.includes(rest.join('/'))) select.value = rest.join('/');
  void show(select.value);
}
