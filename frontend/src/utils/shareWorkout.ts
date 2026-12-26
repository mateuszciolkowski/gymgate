import { SHARE_CARD, shareFileName, type ShareShape } from "./shareCard";

function draw(shapes: readonly ShareShape[]): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_CARD.width;
  canvas.height = SHARE_CARD.height;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  for (const s of shapes) {
    g.fillStyle = s.fill;
    if (s.kind === "rect") {
      g.beginPath();
      // Safari before 16 has no roundRect: square corners there.
      if (s.radius && "roundRect" in g) g.roundRect(s.x, s.y, s.width, s.height, s.radius);
      else g.rect(s.x, s.y, s.width, s.height);
      g.fill();
    } else {
      g.font = `${s.bold ? 700 : 400} ${s.size}px "DM Sans", sans-serif`;
      g.textAlign = s.end ? "right" : "left";
      g.fillText(s.text, s.x, s.y);
    }
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/png"));
}

/** The system share sheet with the picture; a browser that cannot share files saves it instead. Closing the sheet is not an error. */
export async function shareWorkout(shapes: readonly ShareShape[], date: string): Promise<void> {
  const file = new File([await draw(shapes)], shareFileName(date), { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name !== "AbortError") throw e;
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  URL.revokeObjectURL(url);
}
