import { existsSync, writeFileSync } from "node:fs";
import type { Hyperbrowser } from "@hyperbrowser/sdk";
import type { Changes, Page } from "./compare.mts";

type Crawl = Awaited<ReturnType<Hyperbrowser["crawl"]["get"]>>;

export function changes(before: Crawl, after: Crawl): Changes {
  const origins = new Set<string>();
  function pages(job: Crawl) {
    if (job.status !== "completed" || job.error || job.currentPageBatch !== 1 ||
        job.totalPageBatches !== 1 || !job.data?.length || job.data.length > 100 ||
        job.data.length !== job.totalCrawledPages) {
      throw new Error("Use a complete, nonempty crawl that fits in one batch");
    }
    const result = new Map<string, Page>();
    for (const page of job.data) {
      if (page.status !== "completed" || page.error || !page.markdown?.trim()) {
        throw new Error("Each page must have a successful Markdown result");
      }
      const url = new URL(page.url);
      origins.add(url.origin);
      const path = url.pathname;
      if (origins.size !== 1 || !["http:", "https:"].includes(url.protocol) ||
          url.href !== url.origin + path || path.length > 512 || result.has(path)) {
        throw new Error("Use one site and unique paths (max 512 characters), without credentials, queries or fragments");
      }
      result.set(path, { path, markdown: page.markdown });
    }
    return result;
  }
  const oldPages = pages(before);
  const newPages = pages(after);
  return {
    removed: [...oldPages.values()].filter(page => !newPages.has(page.path)),
    added: [...newPages.values()].filter(page => !oldPages.has(page.path)),
  };
}

if (import.meta.main) {
  if (existsSync("snapshot.json")) throw new Error("Keep the old snapshot and capture from a fresh directory");
  const { BEFORE_CRAWL_ID: before, AFTER_CRAWL_ID: after, HYPERBROWSER_API_KEY: apiKey } = process.env;
  if (!apiKey || !before || !after || before === after ||
      ![before, after].every(id => /^[a-zA-Z0-9_-]+$/.test(id))) {
    throw new Error("Set HYPERBROWSER_API_KEY and two distinct BEFORE_CRAWL_ID and AFTER_CRAWL_ID values");
  }
  const { Hyperbrowser } = await import("@hyperbrowser/sdk");
  const client = new Hyperbrowser({ apiKey });
  const get = (id: string) => client.crawl.get(id, { page: 1, batchSize: 100 });
  const snapshot = JSON.stringify(changes(await get(before), await get(after))) + "\n";
  if (Buffer.byteLength(snapshot) > 256 * 1024) throw new Error("Use a smaller pair of crawls");
  writeFileSync("snapshot.json", snapshot, { flag: "wx", mode: 0o600 });
}
