/**
 * Sets Exercise.videoUrl from a manifest (admin tooling, same gates as exercise-photos.ts).
 *
 *   tsx scripts/exercise-videos.ts apply <manifest.json>            → dry run: validates, writes nothing
 *   tsx scripts/exercise-videos.ts apply <manifest.json> --commit   → sets videoUrl in one transaction
 *
 * Manifest: [{ "exerciseId", "videoUrl": "exercise-videos/<slug>_<exerciseId>[-vN].mp4" }]
 * Every file must exist in backend/uploads and already be served by PUBLIC_API_BASE (deployed), otherwise nothing is written.
 * Rollback: a manifest with the previous values (or set videoUrl back to null by hand) after a fresh backup.
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";
import { pathToFileURL } from "url";

const PUBLIC_API_BASE = process.env.PUBLIC_API_BASE ?? "https://gymgate-api.mateuszciolkowski.pl";

export type VideoEntry = { exerciseId: string; videoUrl: string };

/** Offline checks of one manifest entry (name shape, folder, own exercise id). */
export function videoEntryErrors(e: VideoEntry): string[] {
  const errors: string[] = [];
  if (!/^exercise-videos\/[a-z0-9-]+_[0-9a-f-]{36}(-v\d+)?\.mp4$/.test(e.videoUrl))
    errors.push(`${e.videoUrl}: bad name (exercise-videos/<slug>_<exerciseId>[-vN].mp4)`);
  if (!e.videoUrl.includes(e.exerciseId)) errors.push(`${e.videoUrl}: file name does not contain exerciseId ${e.exerciseId}`);
  return errors;
}

const dbHost = () => {
  try {
    return new URL(process.env.DATABASE_URL ?? "").host;
  } catch {
    return "?";
  }
};

async function apply(manifestPath: string, commit: boolean) {
  const prisma = new PrismaClient();
  try {
    const entries: VideoEntry[] = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    const errors: string[] = [];
    for (const e of entries) {
      errors.push(...videoEntryErrors(e));
      if (!fs.existsSync(path.join(process.cwd(), "uploads", e.videoUrl))) errors.push(`${e.videoUrl}: missing in backend/uploads`);
      const res = await fetch(`${PUBLIC_API_BASE}/uploads/${e.videoUrl}`, { method: "HEAD" }).catch(() => null);
      if (!res || res.status !== 200) errors.push(`${e.videoUrl}: not served by ${PUBLIC_API_BASE} (HTTP ${res?.status ?? "error"}) — deploy first`);
      const ex = await prisma.exercise.findUnique({ where: { id: e.exerciseId }, select: { name: true, videoUrl: true } });
      if (!ex) errors.push(`${e.exerciseId}: exercise not found`);
      else console.error(`SET "${ex.name}" ${ex.videoUrl ?? "(none)"} → ${e.videoUrl}`);
    }
    console.error(`DB host: ${dbHost()} · entries: ${entries.length} · errors: ${errors.length}`);
    if (errors.length) {
      errors.forEach((m) => console.error(`  ✗ ${m}`));
      process.exitCode = 1;
      return;
    }
    if (!commit) return console.error("Dry run OK. Re-run with --commit to write.");
    await prisma.$transaction(entries.map((e) => prisma.exercise.update({ where: { id: e.exerciseId }, data: { videoUrl: e.videoUrl } })));
    console.error(`✅ Set videoUrl on ${entries.length} exercises.`);
  } finally {
    await prisma.$disconnect();
  }
}

// Run only when executed directly (the test imports videoEntryErrors).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, file, ...rest] = process.argv.slice(2);
  (cmd === "apply" && file ? apply(file, rest.includes("--commit")) : Promise.reject(new Error("usage: apply <manifest.json> [--commit]"))).catch(
    (err) => {
      console.error("❌", err instanceof Error ? err.message : err);
      process.exitCode = 1;
    },
  );
}
