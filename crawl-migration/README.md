# Where did this page move?

After a docs migration, compare two completed Hyperbrowser crawls. For each
missing path, look for similar text at a new path. Review the pairs before
writing any redirects. The example never changes your site.

## Try it offline

Use Node 24.24+ on 24.x or 26.15.1+ on 26.x. From this directory, run the
handwritten sample and tests without installing anything or setting a key.

```sh
node compare.mts sample.json
node --test review.test.mts
```

The old returns page matches `/help/refunds` at 91. Open [sample.json](sample.json)
and look at the refund window. Thirty days became sixty. The match helps you
find the new page, but you still need to check the policy. The sizing page has
no clear match.

The score counts words in order, allowing gaps. Divide twice the longest common
subsequence length by the two word counts combined, as a rounded percentage.
Fewer than eight shared words in order scores zero. A candidate needs 75 or
more and a ten-point lead. A tie, a low score or no new pages gives `null`.
The score still shows the best match. If two pages tie at 100, you'll see
`null` and 100. Check for shared navigation text and several old paths
pointing to the same new page.

## Use your own crawls

Use two equally scoped Markdown crawls of public docs on the same origin.
Check coverage first. A page missing from a crawl can still exist on the site.
Use up to 100 pages per crawl with distinct paths and no credentials, queries
or fragments. The example skips unchanged paths, even if their text changed.

Install the SDK for this step only. Set `HYPERBROWSER_API_KEY`, `BEFORE_CRAWL_ID`
and `AFTER_CRAWL_ID` in your shell. [capture.mts](capture.mts) calls
`client.crawl.get` for each ID. It never starts a crawl. Check your account
limits before using the API. Unset the key when you finish the capture.

```sh
npm install --ignore-scripts --no-audit --no-fund --package-lock=false
node capture.mts
node compare.mts snapshot.json
```

Capture rejects failed pages and partial batches. It writes paths and Markdown
to a new private `snapshot.json` (256 KiB maximum). Keep that file out of Git.
If it already exists, keep it with any saved job and use a fresh directory.

<details>
<summary>Finish a slow comparison in another process (optional)</summary>

Use the direct command for small inputs. For 50 old pages and 50 new
ones with 500 words each, the inner loop runs 625 million times. You can
save the comparison and run it later on the same machine. Use a private,
persistent disk. The worker needs no API key.

In a clean copy with npm 11, review Primitive First Worker and the
generated `first-job/job.json` before starting the worker.

```sh
npx --workspaces=false --ignore-scripts @primitivesystemsdev/first-worker@0.87.0 --init --from './compare.mts#compare'
node first-job/worker.mjs check-module
node queue.mjs save move-1 sample.json
```

Close the terminal. Even if you missed the reply, return to this directory
and check the same ID with the exact file. Don't save again.

```sh
node queue.mjs check move-1 sample.json
```

If you get a report, you're done. On a conflict or error, stop and check the
original queue, ID and file. Only for `pending` with no worker running, run
this on macOS or Linux. After a timeout or interruption, check again first.

```sh
node first-job/worker.mjs work-checked move-1 --timeout-ms 120000 --input-file sample.json
node queue.mjs check move-1 sample.json
```

The final check reads the saved report. For a new comparison use a new ID
and replace `sample.json` with `snapshot.json` throughout the worker steps.
Keep the queue and input together until you finish checking the results.

</details>
