import { isId } from "@/lib/ids";
import { getSetlist, listSongOptions } from "@/lib/queries";
import type { SetlistSnapshot } from "@/lib/types";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) return new Response(null, { status: 400 });
  const includeSongs = new URL(request.url).searchParams.has("songs");
  const [setlist, songs] = await Promise.all([getSetlist(id), includeSongs ? listSongOptions() : undefined]);
  return Response.json({ setlist, songs } satisfies SetlistSnapshot, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
