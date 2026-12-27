// Run with node --import tsx --test scripts/test-editorial-media.mts
import assert from "node:assert/strict";
import test from "node:test";
import { mediaPatch } from "../lib/business/editorial-media";
import { draftConflict } from "../lib/business/editorial-store";
import { videoAddress, videoSlots, videoSource } from "../sanity/video-source";
import { directVideo } from "../sanity/editorial";
import type { EditorialEntry } from "../sanity/content-types";
import { newsCoverVideo, resolveEntryVideo } from "../sanity/video-preview";

const mp4 = "https://www.andymusic.ro/ANDYmedia_Retrospectiva_2026_V3_MASTER_4K.mp4";
const local = "/noutati/video-2017.mp4";
const youtube = "https://youtu.be/1ii8ItceqWw";
const vimeo = "https://vimeo.com/123456789/abc123";
const metadata = {
  _type: "editorialVideo", title: "Test", description: "Descriere",
  poster: { asset: { _ref: "image-custom" } }, uploadDate: "2026-01-01T10:00:00Z",
};
const form = (data: Record<string, string>) => {
  const values = new FormData();
  for (const [key, value] of Object.entries(data)) values.set(key, value);
  return values;
};
const prepared = { posters: new Map(), files: new Map() };

const news: EditorialEntry = {
  _type: "news", _id: "news-test", slug: "test", title: "Test", description: "Test",
  mainImage: { localUrl: "/cover.jpg" },
};

test("Only a playable news video replaces the standalone cover", () => {
  assert.equal(newsCoverVideo(news), undefined);
  assert.equal(newsCoverVideo({ ...news, video: { mp4Url: "/invalid", poster: news.mainImage } }), undefined);
  assert.equal(newsCoverVideo({ ...news, _type: "offer", video: { mp4Url: local } }), undefined);
  for (const video of [{ mp4Url: local }, { mp4Url: mp4 }, { fileUrl: mp4 }, { embedUrl: youtube }, { embedUrl: vimeo }]) {
    assert.equal(newsCoverVideo({ ...news, video }), video);
  }
});

test("News uses the cover on the lead video and card, preserving source priority and stored posters", async () => {
  const fileUrl = "https://cdn.sanity.io/files/example/production/0123456789abcdef.mp4";
  const video = { fileUrl, mp4Url: mp4, embedUrl: youtube, poster: { localUrl: "/poster.jpg" }, ratio: 3 / 4 };
  const entry = { ...news, video };
  const preview = await resolveEntryVideo(entry, video);
  assert.equal(preview?.src, fileUrl);
  assert.equal(preview?.ratio, 3 / 4);
  assert.equal(preview?.poster, news.mainImage?.localUrl);
  assert.equal(video.poster.localUrl, "/poster.jpg");
  assert.equal((await resolveEntryVideo({ ...entry, mainImage: undefined }, video))?.poster, "/poster.jpg");
  assert.equal((await resolveEntryVideo({ ...entry, _type: "offer" }, video))?.poster, "/poster.jpg");
  const card = { ...news, previewVideo: video };
  assert.equal(newsCoverVideo(card), video);
  assert.equal((await resolveEntryVideo(card, video))?.poster, news.mainImage?.localUrl);
});

test("The first playable inline clip takes the cover only when there is no playable main clip", async () => {
  const inline = { _type: "editorialVideo", embedUrl: "https://www.youtube.com/shorts/1ii8ItceqWw" };
  const second = { _type: "editorialVideo", mp4Url: local };
  const entry = { ...news, video: { mp4Url: "/invalid" }, body: [{ _type: "editorialVideo" }, inline, second] };
  assert.equal(newsCoverVideo(entry), inline);
  const preview = await resolveEntryVideo(entry, inline);
  assert.equal(preview?.poster, news.mainImage?.localUrl);
  assert.equal(preview?.ratio, 9 / 16);
  assert.notEqual((await resolveEntryVideo(entry, second))?.poster, news.mainImage?.localUrl);
  const video = { mp4Url: local };
  assert.equal(newsCoverVideo({ ...entry, video }), video);
});

test("Only supported providers and safe direct MP4 paths reach a player", () => {
  assert.equal(videoSource(local)?.address, "https://www.andymedia.ro" + local);
  assert.equal(videoSource(mp4)?.src, mp4);
  assert.equal(videoSource(youtube)?.embed, "https://www.youtube-nocookie.com/embed/1ii8ItceqWw");
  assert.equal(videoSource("https://www.youtube.com/shorts/1ii8ItceqWw")?.vertical, true);
  assert.equal(videoSource(vimeo)?.embed, "https://player.vimeo.com/video/123456789?h=abc123");
  assert.equal(directVideo("/film.MP4?v=1#t=15"), "/film.MP4?v=1#t=15");
  for (const url of ["//example.com/a.mp4", "/..//example.com/a.mp4", "https:///film.mp4", "javascript:x",
    "https://example.com/?file=.mp4", "https://user@example.com/x.mp4", "https://youtube.com.example.org/watch?v=1ii8ItceqWw"]) {
    assert.equal(videoSource(url), undefined);
  }
});

test("An unrelated edit, including a full address for a relative MP4, keeps the exact source", () => {
  const current = { video: { ...metadata, mp4Url: local } };
  for (const data of [form({ title: "New" }), form({ videoUrl: "https://www.andymedia.ro" + local })]) {
    assert.deepEqual(mediaPatch("news", current, data, prepared), {});
  }
  assert.throws(() => mediaPatch("news", current, form({ videoUrl: "" }), prepared), /video/);
  assert.deepEqual(mediaPatch("news", current, form({ videoRemove: "on" }), prepared), { video: null });
});

test("File references survive ordinary edits and are cleared on provider change along with generated metadata", () => {
  const id = "file-0123456789abcdef-mp4";
  const url = "https://cdn.sanity.io/files/example/production/0123456789abcdef.mp4";
  const asset = { ...prepared, files: new Map([[url, id]]) };
  const existing = { video: { ...metadata, embedUrl: youtube } };
  const file = { ...metadata, file: { _type: "file", asset: { _type: "reference", _ref: id } }, verifiedAsset: id };
  assert.deepEqual(mediaPatch("equipment", existing, form({ videoUrl: url }), asset), { video: file });
  const doc = { video: { ...file, autoPoster: {}, ratio: 1.5, fileUrl: url } };
  assert.deepEqual(mediaPatch("service", doc, form({ videoUrl: videoAddress(doc.video) }), prepared), {});
  for (const source of [mp4, local, youtube, vimeo]) {
    const next = mediaPatch("news", doc, form({ videoUrl: source }), prepared);
    assert.deepEqual(next.video, { ...metadata, ...([mp4, local].includes(source) ? { mp4Url: source } : { embedUrl: source }) });
  }
});

test("Gallery and body edits preserve keys, captions, text and photos when removing an earlier clip", () => {
  const clip = { ...metadata, _type: "portfolioVideo", embedUrl: youtube };
  const image = { _type: "editorialImage", _key: "photo" };
  const text = { _type: "block", _key: "text" };
  const article = { media: [{ ...clip, _key: "one" }, image, { ...clip, _key: "two" }], body: [text, { ...clip, _key: "three" }] };
  assert.equal(videoSlots("portfolio", article).length, 4);
  const next = mediaPatch("portfolio", article, form({ videoRemove: "on", video1Url: mp4, video2Url: vimeo }), prepared);
  assert.deepEqual(next.media, [image, { ...metadata, _type: "portfolioVideo", _key: "two", mp4Url: mp4 }]);
  assert.deepEqual(next.body, [text, { ...clip, _key: "three", embedUrl: vimeo }]);
  const legacy = { youtubeEmbed: "1ii8ItceqWw" };
  assert.deepEqual(mediaPatch("partner", legacy, form({ videoUrl: youtube }), prepared), {});
  assert.deepEqual(mediaPatch("partner", legacy, form({ videoUrl: mp4 }), prepared),
    { video: { _type: "editorialVideo", mp4Url: mp4 }, youtubeEmbed: null });
});

test("Links are independent of video and keep stable Sanity keys", () => {
  const link = { _type: "editorialLink", _key: "saved", href: mp4, label: "Film" };
  const article = { video: { embedUrl: youtube }, links: [link] };
  const values = form({ associatedLinks: "1", associatedKey: "saved", associatedLabel: "Film", associatedHref: mp4 });
  assert.deepEqual(mediaPatch("news", article, values, prepared), {});
  values.set("associatedHref", "/servicii");
  assert.deepEqual(mediaPatch("offer", article, values, prepared), { links: [{ ...link, href: "/servicii" }] });
  values.set("associatedHref", "javascript:alert(1)");
  assert.throws(() => mediaPatch("news", article, values, prepared), /links/);
  assert.deepEqual(mediaPatch("offer", article, form({ associatedLinks: "1" }), prepared), { links: [] });
});

test("An independent Studio draft or changed published revision blocks overwriting in PRO", () => {
  const published = { _id: "x", _type: "news", _rev: "r1" };
  const draft = { ...published, _id: "drafts.x", _rev: "r2" };
  assert.equal(draftConflict(undefined, published), false);
  assert.equal(draftConflict(draft, published), true);
  assert.equal(draftConflict({ ...draft, proSourceRevision: "r0" }, published), true);
  assert.equal(draftConflict({ ...draft, proSourceRevision: "r1" }, published), false);
});
