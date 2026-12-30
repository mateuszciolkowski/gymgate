import { THING_PICTURES } from "@/components/lifted/thingPictures";
import { shareFileName, type SharePicture } from "./shareCard";

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    // Without its drawing the picture still says everything.
    image.onerror = () => resolve(null);
    image.src = src;
  });

/** The picture as a PNG file, drawn before it is sent: the share sheet opens only right after a tap. */
export async function drawShareCard({ width, height, shapes }: SharePicture, date: string): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  await Promise.all([400, 700].map((w) => document.fonts?.load(`${w} 36px "DM Sans"`, "aą").catch(() => undefined)));
  for (const s of shapes) {
    if (s.kind === "thing") {
      const image = await load(THING_PICTURES[s.thing]);
      if (image) {
        const fit = Math.min(s.width / image.naturalWidth, s.height / image.naturalHeight);
        const [w, h] = [image.naturalWidth * fit, image.naturalHeight * fit];
        g.drawImage(image, s.x + (s.width - w) / 2, s.y + (s.height - h) / 2, w, h);
      }
      continue;
    }
    g.fillStyle = s.fill;
    if (s.kind === "rect") {
      g.beginPath();
      // Safari before 16 has no roundRect: square corners there.
      if (s.radius && "roundRect" in g) g.roundRect(s.x, s.y, s.width, s.height, s.radius);
      else g.rect(s.x, s.y, s.width, s.height);
      g.fill();
    } else if (s.kind === "path") {
      g.save();
      g.translate(s.x, s.y);
      g.scale(s.scale, s.scale);
      g.fill(new Path2D(s.d));
      g.restore();
    } else {
      g.font = `${s.bold ? 700 : 400} ${s.size}px "DM Sans", sans-serif`;
      g.textAlign = s.end ? "right" : "left";
      g.fillText(s.text, s.x, s.y);
    }
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/png"));
  return new File([blob], shareFileName(date), { type: "image/png" });
}

/** The system share sheet with the picture; a browser that cannot share files saves it instead. Closing the sheet is not an error. */
export async function sendPicture(file: File): Promise<void> {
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
