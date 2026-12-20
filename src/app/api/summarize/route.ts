import { z } from "zod";
import { errorResponse, structured } from "@/lib/server/gemini";
import { SUMMARIZE_SYSTEM } from "@/lib/server/prompts";
import { AuthError, verifyRequest } from "@/lib/server/verify";

const Body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) }))
    .min(1)
    .max(200),
});

const Result = z.object({ title: z.string(), summary: z.string() });

export async function POST(req: Request) {
  try {
    await verifyRequest(req);
  } catch (e) {
    if (e instanceof AuthError) return Response.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Format request tidak valid" }, { status: 400 });

  const transcript = parsed.data.messages
    .map((m) => `${m.role === "user" ? "Pengguna" : "Tutor"}: ${m.content}`)
    .join("\n\n");

  try {
    const out = await structured(
      Result,
      SUMMARIZE_SYSTEM,
      `<transkrip>\n${transcript}\n</transkrip>`,
      req.signal,
    );
    if (!out) return Response.json({ title: "Sesi latihan", summary: "" });
    return Response.json({ title: out.title.slice(0, 80), summary: out.summary.slice(0, 600) });
  } catch (err) {
    return errorResponse(err);
  }
}
