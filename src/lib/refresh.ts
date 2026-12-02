import "server-only";
import { revalidatePath } from "next/cache";
import { notifySetlistChange } from "@/lib/setlist-events";

export function refreshApp(setlistId?: string) {
  revalidatePath("/", "layout");
  notifySetlistChange(setlistId);
}
