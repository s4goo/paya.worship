const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"]);

export function youtubeHref(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!YOUTUBE_HOSTS.has(host)) return null;
  url.protocol = "https:";
  return url.toString();
}

function isVideoId(value: string | undefined): value is string {
  return !!value && /^[A-Za-z0-9_-]{11}$/.test(value);
}

export function youtubeVideoId(value: string) {
  const href = youtubeHref(value);
  if (!href) return null;
  const url = new URL(href);
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    return isVideoId(id) ? id : null;
  }
  const watchId = url.searchParams.get("v");
  if (isVideoId(watchId ?? undefined)) return watchId;
  const parts = url.pathname.split("/").filter(Boolean);
  const marker = parts.findIndex((part) => part === "embed" || part === "shorts" || part === "live" || part === "v");
  const id = marker >= 0 ? parts[marker + 1] : undefined;
  return isVideoId(id) ? id : null;
}

export function youtubePlaylistHref(values: string[]) {
  const ids = values.map(youtubeVideoId).filter((id): id is string => Boolean(id));
  if (ids.length === 0) return null;
  return `https://www.youtube.com/watch_videos?video_ids=${ids.join(",")}`;
}
