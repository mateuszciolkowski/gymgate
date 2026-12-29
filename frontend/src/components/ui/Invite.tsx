import type { ReactNode } from "react";
import hip from "@/assets/photos/hip.webp";
import squat from "@/assets/photos/squat.webp";

const PHOTOS = { hip, squat };

/**
 * An empty place that invites (ADR 141): what a tap gives, instead of what is missing. The photo is one of the exercise
 * photos, kept in the bundle so it shows at once. `children`: the button and what goes under it. Same as the app's Invite.
 */
export function Invite({ photo, title, text, children }: { photo?: keyof typeof PHOTOS; title: ReactNode; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3.5">
      {photo && <img src={PHOTOS[photo]} alt="" width={640} height={296} className="gg-look-thumb block w-full h-[148px] object-cover rounded-2xl" style={{ objectPosition: "50% 45%", background: "#fff" }} />}
      <div>
        {typeof title === "string" ? (
          <h2 className="font-barlow font-extrabold text-[20px] leading-tight m-0" style={{ color: "var(--gg-text)" }}>{title}</h2>
        ) : title}
        <p className="text-[14px] leading-5 m-0 mt-1" style={{ color: "var(--gg-text-sub)" }}>{text}</p>
      </div>
      {children}
    </div>
  );
}
