import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { getJob } from "@/lib/store";
import type { ResumeSection } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PrintResume({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const job = await getJob(decodeURIComponent(raw));
  if (!job?.tailored) notFound();
  const r = job.tailored.resume;
  const fileTitle = `${r.name || "Resume"} - ${job.company}`.replace(/[^\w .-]/g, "");

  return (
    <>
      <title>{fileTitle}</title>
      <style>{`@page { size: A4; margin: 12mm 14mm; } body { background: #fff; }`}</style>
      <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-paper px-6 py-3 text-sm">
        <span className="text-muted">
          Resume for {job.title} at {job.company}. In the print window, pick &quot;Save as PDF&quot; and turn off headers and footers.
        </span>
        <PrintButton />
      </div>
      <article className="mx-auto max-w-[800px] bg-white px-10 py-10 text-[12.5px] leading-[1.45] text-black print:p-0">
        <header className="text-center">
          <h1 className="font-display text-[26px] font-semibold">{r.name}</h1>
          {r.headline && <p className="mt-0.5 text-[13px]">{r.headline}</p>}
          {r.contact && <p className="mt-0.5 text-[11.5px] text-neutral-700">{r.contact}</p>}
        </header>
        {r.summary && (
          <Block title="Summary">
            <p>{r.summary}</p>
          </Block>
        )}
        {r.skills.length > 0 && (
          <Block title="Skills">
            <ul className="space-y-0.5">
              {r.skills.map((g) => (
                <li key={g.group}>
                  <span className="font-semibold">{g.group}:</span> {g.items.join(", ")}
                </li>
              ))}
            </ul>
          </Block>
        )}
        {r.experience.length > 0 && <Sections title="Experience" items={r.experience} />}
        {r.projects.length > 0 && <Sections title="Projects" items={r.projects} />}
        {r.education.length > 0 && <Sections title="Education" items={r.education} />}
        {r.extras.length > 0 && (
          <Block title="More">
            <ul className="list-disc pl-5">
              {r.extras.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Block>
        )}
      </article>
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 break-inside-avoid-page">
      <h2 className="mb-1.5 border-b border-black pb-0.5 font-sans text-[11.5px] font-bold uppercase tracking-[0.12em]">{title}</h2>
      {children}
    </section>
  );
}

function Sections({ title, items }: { title: string; items: ResumeSection[] }) {
  return (
    <Block title={title}>
      <div className="space-y-2.5">
        {items.map((s, i) => (
          <div key={`${s.title}-${i}`} className="break-inside-avoid">
            <div className="flex justify-between gap-4">
              <span className="font-semibold">
                {s.title}
                {s.org ? <span className="font-normal">, {s.org}</span> : null}
              </span>
              <span className="shrink-0 text-neutral-700">{[s.location, s.dates].filter(Boolean).join(" · ")}</span>
            </div>
            {s.meta && <div className="text-[11.5px] italic text-neutral-700">{s.meta}</div>}
            {s.bullets.length > 0 && (
              <ul className="mt-0.5 list-disc space-y-0.5 pl-5">
                {s.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </Block>
  );
}
