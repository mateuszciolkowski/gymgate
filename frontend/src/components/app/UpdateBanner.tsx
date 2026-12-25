import { useEffect, useState } from "react";
import { applyPwaUpdate, subscribePwaUpdate } from "@/utils/pwaUpdate";

export function UpdateBanner() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => subscribePwaUpdate(setNeedRefresh), []);

  if (!needRefresh) return null;

  return (
    <div
      className="px-4 py-2 flex items-center justify-between gap-3"
      style={{
        background: "var(--gg-active-bg)",
        borderBottom: "1px solid var(--gg-active-border)",
      }}
    >
      <p className="text-label font-semibold" style={{ color: "var(--gg-active-border)" }}>
        Dostępna nowa wersja aplikacji
      </p>
      <button
        type="button"
        disabled={installing}
        onClick={() => {
          setInstalling(true);
          void applyPwaUpdate();
        }}
        className="hit-44 text-label font-bold underline cursor-pointer disabled:cursor-default"
        style={{ color: "var(--gg-active-border)" }}
      >
        {installing ? "Odświeżanie…" : "Odśwież"}
      </button>
    </div>
  );
}
