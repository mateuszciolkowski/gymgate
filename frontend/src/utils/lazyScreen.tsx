import { lazy, Suspense, useState, type ComponentType, type LazyExoticComponent } from "react";
import { LoadFailed } from "@/components/app/LoadFailed";
import { LoadingData } from "@/components/app/LoadingData";

const preloads: Array<() => Promise<unknown>> = [];

/**
 * A screen in a file of its own, fetched when it is first opened (#477). The service worker stores these files ahead, so
 * they open offline too. A failed download (no internet before that, an old file gone after a deploy) shows a message
 * instead of reaching the root error boundary, and the next opening tries again.
 */
export function lazyScreen<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  let loaded: ComponentType<P> | null = null;
  let pending: LazyExoticComponent<ComponentType<P>>;
  const fetchScreen = async () => (loaded ??= await load());
  const renew = () => {
    pending = lazy(() =>
      fetchScreen().then(
        (screen) => ({ default: screen }),
        () => {
          renew();
          return { default: LoadFailed as ComponentType<P> };
        },
      ),
    );
  };
  renew();
  preloads.push(fetchScreen);

  return function LazyScreen(props: P) {
    // Fixed for as long as the screen is open: swapping the component would drop its state.
    const [Screen] = useState<ComponentType<P>>(() => loaded ?? (pending as unknown as ComponentType<P>));
    return (
      <Suspense fallback={<LoadingData />}>
        <Screen {...props} />
      </Suspense>
    );
  };
}

/** Fetches every screen in the background, so the first visit works offline before the service worker takes over. */
export async function preloadScreens(): Promise<void> {
  for (const preload of preloads) await preload().catch(() => undefined);
}
