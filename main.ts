// Boost X 20261211 — entry validator.
//
// Reads POSTS.json sitting next to this file, checks that every entry is a
// well-formed X status URL belonging to the one expected account, and prints
// a small JSON summary. No network, no dependencies, same output every run.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_ACCOUNT = "ahadmalam2026";

type PostCheck = {
  url: string;
  account: string | null;
  statusId: string | null;
  ok: boolean;
};

// A valid entry looks like https://x.com/<account>/status/<digits> and
// nothing else: no query string, no fragment, no extra path segments.
function checkPost(raw: unknown): PostCheck {
  if (typeof raw !== "string") {
    return { url: String(raw), account: null, statusId: null, ok: false };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { url: raw, account: null, statusId: null, ok: false };
  }

  const segments = parsed.pathname.split("/").filter((part) => part !== "");
  const account = segments.length === 3 ? segments[0] : null;
  const statusId = segments.length === 3 ? segments[2] : "";

  const ok =
    parsed.protocol === "https:" &&
    parsed.hostname === "x.com" &&
    segments.length === 3 &&
    segments[1] === "status" &&
    /^[0-9]+$/.test(statusId) &&
    parsed.search === "" &&
    parsed.hash === "";

  return { url: raw, account, statusId: ok ? statusId : null, ok };
}

function loadPosts(): unknown[] {
  const here = dirname(fileURLToPath(import.meta.url));
  const text = readFileSync(join(here, "POSTS.json"), "utf8");
  const data: unknown = JSON.parse(text);
  if (
    typeof data === "object" &&
    data !== null &&
    Array.isArray((data as { posts?: unknown }).posts)
  ) {
    return (data as { posts: unknown[] }).posts;
  }
  return [];
}

function main(): void {
  const posts = loadPosts();
  const checks = posts.map(checkPost);

  const accounts = new Set(
    checks.map((check) => check.account).filter((name) => name !== null),
  );
  const allValid = checks.length > 0 && checks.every((check) => check.ok);
  const allFromOneAccount =
    accounts.size === 1 && accounts.has(EXPECTED_ACCOUNT);
  // Each listed post must be a different post: the same status id twice
  // would waste a slot and quote one pool post two times.
  const statusIds = checks
    .map((check) => check.statusId)
    .filter((id) => id !== null);
  const distinctPosts = new Set(statusIds).size === checks.length;

  const summary = {
    post_count: checks.length,
    x_account: EXPECTED_ACCOUNT,
    all_from_one_account: allFromOneAccount,
    all_valid: allValid,
    distinct_posts: distinctPosts,
    complete: allValid && allFromOneAccount && distinctPosts,
  };

  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
}

main();
