import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changes } from "./capture.mts";
import { compare } from "./compare.mts";

const sample = JSON.parse(readFileSync(new URL("sample.json", import.meta.url), "utf8"));

test("flags a possible move even when a policy detail has changed", () => {
  assert.deepEqual(compare(sample), [
    { from: "/manual/returns", candidate: "/help/refunds", score: 91 },
    { from: "/manual/sizing", candidate: null, score: 0 },
  ]);
});

test("ties and very short matches need a human", () => {
  const page = sample.removed[0];
  const short = { path: "/b", markdown: "Home" };
  const added = ["/a1", "/a2"].map(path => ({ ...page, path }));
  assert.deepEqual(compare({ removed: [page, short], added: [...added, { ...short, path: "/b1" }] }), [
    { from: page.path, candidate: null, score: 100 },
    { from: short.path, candidate: null, score: 0 },
  ]);
});

function crawl(...paths: string[]) {
  return {
    jobId: "fixture", status: "completed" as const, totalCrawledPages: paths.length,
    batchSize: 100, currentPageBatch: 1, totalPageBatches: 1,
    data: paths.map(path => ({
      url: "https://docs.example.org" + path, status: "completed" as const, markdown: "Docs",
    })),
  };
}

test("keeps only paths missing on the other side", () => {
  assert.deepEqual(changes(crawl("/", "/old"), crawl("/", "/new")), {
    removed: [{ path: "/old", markdown: "Docs" }],
    added: [{ path: "/new", markdown: "Docs" }],
  });
});

test("a better match at an existing URL cannot displace a new page", () => {
  const before = crawl("/guide", "/manual/returns");
  const after = crawl("/guide", "/help/refunds");
  after.jobId = "after";
  before.data[1].markdown = sample.removed[0].markdown;
  after.data[0].markdown = sample.removed[0].markdown;
  after.data[1].markdown = sample.added[0].markdown;

  assert.deepEqual(compare(changes(before, after)), [
    { from: "/manual/returns", candidate: "/help/refunds", score: 91 },
  ]);
});

test("partial coverage and ambiguous URLs cannot silently remove pages", () => {
  const old = crawl("/");
  assert.throws(() => changes(old, { ...old, totalPageBatches: 2 }), /one batch/);
  assert.throws(() => changes(old, { ...old, totalCrawledPages: 3 }), /one batch/);
  const many = Array.from({ length: 101 }, (_, i) => "/" + i);
  assert.throws(() => changes(old, crawl(...many)), /one batch/);
  assert.throws(() => changes(old, crawl("/help?lang=en")), /unique paths/);
  assert.throws(() => changes(old, crawl("/help", "/help")), /unique paths/);
  assert.throws(() => changes(old, crawl("/guide/../help", "/help")), /unique paths/);
  assert.throws(() => changes(old, { ...old, status: "running" }), /one batch/);
  assert.throws(() => changes(old, { ...old, data: [{ ...old.data[0], status: "failed" }] }), /Markdown/);
});
