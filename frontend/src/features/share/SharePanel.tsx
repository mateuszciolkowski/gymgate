import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { shareCard, type ShareWorkout } from "@/utils/shareCard";
import { drawShareCard, sendPicture } from "@/utils/shareWorkout";
import { showToast } from "@/utils/toast";
import type { WorkoutSummary } from "@/utils/workoutSummary";
import { createShareLink, deleteShareLink, loadShareLink, shareErrorText } from "@/utils/workoutShare";

/** "Udostępnij": the picture, seen before it is sent (ADR 160), or a link (#661, ADR 156). The link is made on a tap and can be switched off here at any time. */
export function SharePanel({ workoutId, workout, summary }: { workoutId: string; workout: ShareWorkout; summary: WorkoutSummary }) {
  const [link, setLink] = useState<string | null>(null);
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    // Without an answer the panel offers to make a link; making it again returns the same one.
    loadShareLink(workoutId).then((l) => current && setLink(l), () => undefined);
    return () => {
      current = false;
    };
  }, [workoutId]);

  // Drawn once: the window is over the finished workout, which does not change under it.
  const card = useRef({ workout, summary });
  useEffect(() => {
    let url: string | null = null;
    let current = true;
    const { workout: w, summary: s } = card.current;
    drawShareCard(shareCard(w, s), w.date).then(
      (file) => {
        if (!current) return;
        url = URL.createObjectURL(file);
        setPicture({ file, url });
      },
      () => current && showToast("Nie udało się przygotować zdjęcia"),
    );
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  const run = async (work: () => Promise<unknown>, message = shareErrorText) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      showToast(message(error));
    }
    setBusy(false);
  };
  const send = async () => {
    if (!link) return;
    if (!navigator.share) {
      await navigator.clipboard.writeText(link);
      showToast("Link skopiowany");
      return;
    }
    try {
      await navigator.share({ url: link });
    } catch (e) {
      if ((e as Error).name !== "AbortError") throw e;
    }
  };

  return (
    <div className="flex flex-col gap-3" data-testid="share-panel">
      <section className="rounded-xl p-4" style={{ background: "var(--gg-surface2)" }}>
        <h4 className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>Zdjęcie</h4>
        <p className="m-0 mt-1 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Wszystkie serie i ciężary. Bez imienia i siłowni.</p>
        {picture && (
          <img
            data-testid="share-preview"
            src={picture.url}
            alt="Podgląd zdjęcia z treningu"
            className="mx-auto mt-3 block h-auto max-h-[48dvh] w-auto max-w-full rounded-xl"
          />
        )}
        <Button fullWidth className="mt-3" disabled={busy || !picture} onClick={() => picture && void run(() => sendPicture(picture.file), () => "Nie udało się udostępnić treningu")}>
          Wyślij zdjęcie
        </Button>
      </section>
      <section className="rounded-xl p-4" style={{ background: "var(--gg-surface2)" }}>
        <h4 className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>Link</h4>
        <p className="m-0 mt-1 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
          Każdy, kto go ma, zobaczy Twoje imię, ćwiczenia, ciężary i rekordy. Bez siłowni i notatek.
        </p>
        {link && <p data-testid="share-link" className="m-0 mt-2 text-[13px] break-all select-all" style={{ color: "var(--gg-text)" }}>{link}</p>}
        <div className="mt-3 flex flex-col gap-2.5">
          {link ? (
            <>
              <Button fullWidth variant="secondary" disabled={busy} onClick={() => void run(send, () => "Nie udało się wysłać. Skopiuj link ręcznie.")}>Wyślij link</Button>
              <Button fullWidth variant="secondary" disabled={busy} onClick={() => void run(async () => { await deleteShareLink(workoutId); setLink(null); showToast("Link już nie działa"); })}>
                Wyłącz link
              </Button>
            </>
          ) : (
            <Button fullWidth variant="secondary" disabled={busy} onClick={() => void run(async () => setLink(await createShareLink(workoutId)))}>Utwórz link</Button>
          )}
        </div>
      </section>
    </div>
  );
}
