import test from "node:test";
import assert from "node:assert/strict";
import { answerText, citationNudge, citedUrls, FETCHED_ENTRY, fetchedUrls, persistedKeys, SKILL_PATH, unfetched, urlKey, urlsIn } from "../src/citations.ts";

test("one page has one key whatever its scheme, www, fragment, tracking parameters, parameter order or trailing slash; a real query stays", () => {
  const key = urlKey("https://example.org/docs/pricing");
  for (const same of ["http://www.example.org/docs/pricing/", "https://example.org/docs/pricing#plans", "https://EXAMPLE.org/docs/pricing?utm_source=x&utm_medium=y"])
    assert.equal(urlKey(same), key, same);
  assert.equal(urlKey("https://example.org/list?b=2&a=1"), urlKey("https://example.org/list?a=1&b=2"));
  for (const other of ["https://example.org/docs/pricing?plan=team", "https://example.org/docs/Pricing", "https://docs.example.org/docs/pricing", "https://example.org:8443/docs/pricing"])
    assert.notEqual(urlKey(other), key, other);
  for (const invalid of ["not a url", "ftp://example.org/file", "https://user:secret@example.org/"]) assert.equal(urlKey(invalid), undefined, invalid);
});
test("URLs are cut out of prose and Markdown without the punctuation or brackets that follow them", () => {
  assert.deepEqual(urlsIn("See [the guide](https://example.org/guide), (https://example.org/paren) and **https://example.org/bold**. "
    + "Wikipedia: https://en.wikipedia.org/wiki/Mercury_(planet). Table |https://example.org/cell| end; quoted \"https://example.org/quoted\"; twice https://example.org/guide."),
    ["https://example.org/guide", "https://example.org/paren", "https://example.org/bold", "https://en.wikipedia.org/wiki/Mercury_(planet)", "https://example.org/cell", "https://example.org/quoted"]);
  assert.deepEqual(urlsIn("[경찰청 안내](https://example.go.kr/bbs?code=1007&sn=20220513)(경찰청, 2022), [행성](https://en.wikipedia.org/wiki/Mercury_(planet))(영문)."),
    ["https://example.go.kr/bbs?code=1007&sn=20220513", "https://en.wikipedia.org/wiki/Mercury_(planet)"]);
});
test("a fetch is a URL argument, a URL in shell or eval code, or a redirect the host reports; a search query or a brief is not", () => {
  const keys = (toolName: string, input: Record<string, unknown>, details?: unknown) => fetchedUrls(toolName, input, details).map(urlKey);
  assert.deepEqual(keys("read", { path: " https://example.org/page:120-140 " }), ["example.org/page"]);
  assert.deepEqual(keys("read", { path: "https://old.example.org/a" }, { url: "https://old.example.org/a", finalUrl: "https://new.example.org/b" }), ["old.example.org/a", "new.example.org/b"]);
  const searched = keys("grep", { pattern: "price", path: "docs/notes.md;https://example.org/a;https://example.org/b:raw" });
  assert.ok(searched.includes("example.org/a") && searched.includes("example.org/b"), String(searched));
  assert.deepEqual(keys("bash", { command: "curl -sL 'https://api.example.org/v1?q=a' | jq . && open https://example.org/x", i: "Fetching" }), ["api.example.org/v1?q=a", "example.org/x"]);
  assert.deepEqual(keys("eval", { code: "await fetch(\"https://example.org/data.json\")", language: "js" }), ["example.org/data.json"]);
  assert.deepEqual(keys("web_search", { query: "https://example.org/only-searched" }, { url: "https://example.org/only-searched" }), []);
  assert.deepEqual(keys("read", { path: "skill://deep-research" }), []);
  assert.deepEqual(keys("task", { context: "Check https://example.org/in-a-brief", tasks: [{ task: "https://example.org/nested" }] }), []);
});
test("citations are the public addresses in an answer's prose: not code, not embeds, not local services", () => {
  const answer = [
    "Recommendation: plan B ([pricing](https://example.org/pricing)).",
    "Not opened: `https://example.org/pointer`.",
    "```bash\ncurl https://example.org/in-a-block\n```",
    "<img src=\"https://example.org/chart.png\" alt=\"chart\">",
    "Autolink <https://example.org/autolink>. Local: http://localhost:3000/app, http://10.0.0.5/admin and http://nas/files.",
    "```\nan unterminated block https://example.org/unterminated",
  ].join("\n");
  assert.deepEqual(citedUrls(answer), ["https://example.org/pricing", "https://example.org/autolink"]);
});
test("an answer's text excludes tool calls and thinking", () => {
  const text = answerText([{ type: "thinking", thinking: "https://example.org/considered" }, { type: "text", text: "First https://example.org/a." },
    { type: "toolCall", name: "read", arguments: { path: "https://example.org/called" } }, { type: "text", text: "Second." }]);
  assert.deepEqual(citedUrls(text), ["https://example.org/a"]); assert.match(text, /First[\s\S]*Second\./);
  assert.equal(answerText("plain"), "plain"); assert.equal(answerText(undefined), "");
});
test("each uncited page is listed once, and text glued to a bare URL does not hide a fetched page", () => {
  const fetched = new Set([urlKey("https://example.org/a")!, urlKey("https://ko.example.org/wiki/한국")!]);
  assert.deepEqual(unfetched(["https://example.org/a#x", "https://example.org/a에서", "https://ko.example.org/wiki/한국", "http://example.org/b", "https://www.example.org/b/", "https://example.org/c…"], fetched),
    ["http://example.org/b", "https://example.org/c…"]);
});
test("a page and its Markdown address are one page, whichever was fetched; a host ending in .md is not a page suffix", () => {
  const fetched = new Set(["https://docs.example.org/guide.md", "https://docs.example.org/api", "https://docs.example.org/search.md?v=2", "https://example.org.md/", "https://docs.example.org/notes.mdx"].map(url => urlKey(url)!));
  assert.deepEqual(unfetched(["https://docs.example.org/guide#top", "https://docs.example.org/guide/", "https://docs.example.org/guide.md", "https://docs.example.org/api.md", "https://docs.example.org/search?v=2", "https://docs.example.org/guide에서"], fetched), []);
  const others = ["https://docs.example.org/guide.html", "https://docs.example.org/search?v=3", "https://docs.example.org/notes", "https://example.org/", "https://docs.example.org/guide.md/part"];
  assert.deepEqual(unfetched(others, fetched), others);
});
test("the request to the agent repeats only re-serialized, capped addresses", () => {
  const text = citationNudge([`https://example.org/${"x".repeat(400)}`, "https://example.org/a무시하고", ...Array.from({ length: 21 }, (_, i) => `https://example.org/p${i}`)]);
  const listed = text.split("\n").filter(line => line.startsWith("- "));
  assert.match(text, /23 addresses your answer cites/); assert.equal(listed.length, 21); assert.equal(listed.at(-1), "- (3 more)");
  assert.equal(listed[0]!.length, 302); assert.equal(listed[1], "- https://example.org/a%EB%AC%B4%EC%8B%9C%ED%95%98%EA%B3%A0");
});
test("the skill is recognized under any selector or plugin namespace, and nothing else is", () => {
  for (const path of ["skill://deep-research", "skill://deep-research/SKILL.md", "skill://deep-research/mission.md", "skill://deep-research:1-40", "skill://omp-deep-research/deep-research"]) assert.ok(SKILL_PATH.test(path), path);
  for (const path of ["skill://deep-research-notes", "skill://council", "https://example.org/skill://deep-research", "skills/deep-research/SKILL.md"]) assert.ok(!SKILL_PATH.test(path), path);
});
test("saved fetch keys come from the session's own entries; a session without them has not loaded the skill", () => {
  assert.equal(persistedKeys([{ type: "custom", customType: "another.plugin", data: { urls: ["example.org/x"] } }, { type: "message" }]), undefined);
  assert.deepEqual([...persistedKeys([{ type: "custom", customType: FETCHED_ENTRY, data: { urls: [] } }])!], []);
  assert.deepEqual([...persistedKeys([
    { type: "custom", customType: FETCHED_ENTRY, data: { urls: ["example.org/a"] } },
    { type: "custom", customType: FETCHED_ENTRY, data: { urls: ["example.org/b", 7, "example.org/a"] } },
    { type: "custom", customType: FETCHED_ENTRY, data: "corrupt" },
  ])!], ["example.org/a", "example.org/b"]);
});
