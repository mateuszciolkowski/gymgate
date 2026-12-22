import type { NoticeText } from "./noticeText";

/** One change of a plan in words: the trainee's dialog and the coach's summary before sending show the same. */
export function NoticeBody({ text: { title, days, notes } }: { text: NoticeText }) {
  return (
    <section>
      <h3 className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>
        {title}
      </h3>
      {days.map((d, i) => (
        <div key={i} className="mt-2.5">
          {d.name && (
            <div className="text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>
              {d.name}
            </div>
          )}
          <ul className="list-none m-0 p-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
            {d.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ))}
      {notes.map((note) => (
        <p key={note} className="m-0 mt-2.5 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
          {note}
        </p>
      ))}
    </section>
  );
}
