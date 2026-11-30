import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { youtubePlaylistHref, youtubeVideoId } from "./youtube.ts";

describe("youtubeVideoId", () => {
  it("reads the watch id", () => {
    assert.equal(youtubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(youtubeVideoId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(youtubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  });
});

describe("youtubePlaylistHref", () => {
  it("keeps setlist order and skips songs without a video", () => {
    assert.equal(
      youtubePlaylistHref([
        "https://www.youtube.com/watch?v=aaaaaaaaaaa",
        "",
        "https://youtu.be/bbbbbbbbbbb",
      ]),
      "https://www.youtube.com/watch_videos?video_ids=aaaaaaaaaaa,bbbbbbbbbbb",
    );
    assert.equal(youtubePlaylistHref(["", "not a link"]), null);
  });
});