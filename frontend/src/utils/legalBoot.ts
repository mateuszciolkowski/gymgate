import { legalPageFile } from "@/constants/legal";

/**
 * A stale service worker (installed before the legal pages were excluded from `navigateFallback`) answers a navigation
 * to /regulamin.html with the SPA shell, i.e. the login screen (#156). When that happens, fetch the static file (a
 * non-navigation request is not rewritten by the old worker), replace the document with it and ask the browser to
 * fetch the current worker. Returns true when the page was replaced and the app must not mount.
 */
export async function showLegalPageInsteadOfApp(
  loc: Pick<Location, "pathname" | "search"> = location,
): Promise<boolean> {
  const file = legalPageFile(loc.pathname + loc.search);
  if (!file) return false;
  try {
    const res = await fetch(file, { cache: "reload" });
    const html = await res.text();
    if (!res.ok || !/<main[\s>]/i.test(html)) return false;
    document.open();
    document.write(html);
    document.close();
    void navigator.serviceWorker
      ?.getRegistration()
      .then((r) => r?.update())
      .catch(() => {});
    return true;
  } catch {
    return false;
  }
}
