import { NextResponse } from "next/server";
import { resumePdf } from "@/lib/pdf";
import { currentUserId } from "@/lib/session";
import { getJob } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await params;
  const job = await getJob(userId, decodeURIComponent(id));
  if (!job?.tailored) return new NextResponse("No tailored resume for this job yet.", { status: 404 });
  const bytes = await resumePdf(job.tailored.resume);
  const safe = (s: string) => s.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  const file = `${safe(job.tailored.resume.name || "Resume")}_${safe(job.company)}.pdf`;
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
