import { afterEach, describe, expect, it, vi } from "vitest";
import { searchMedical } from "./sources";

const medline = `<nlmSearchResult><list>
<document rank="0" url="https://medlineplus.gov/anemia.html">
<content name="title">&lt;span class="qt0"&gt;Anemia&lt;/span&gt;</content>
<content name="FullSummary">&lt;p&gt;Anemia means low &amp;amp; weak blood.&lt;/p&gt;${"&lt;li&gt;iron&lt;/li&gt;".repeat(500)}</content>
</document>
<document rank="1" url="https://evil.example/x">
<content name="title">Bad</content><content name="FullSummary">bad</content>
</document></list></nlmSearchResult>`;
const esearch = { esearchresult: { idlist: ["123", "456"] } };
const efetch = `<PubmedArticleSet><PubmedArticle><MedlineCitation><PMID Version="1">123</PMID><Article>
<ArticleTitle>Iron <i>therapy</i> review.</ArticleTitle><Abstract>
<AbstractText Label="AIM">Aim text.</AbstractText><AbstractText Label="END">End text.</AbstractText>
</Abstract></Article></MedlineCitation></PubmedArticle></PubmedArticleSet>`;

type Which = "medline" | "esearch" | "efetch";
function mockFetch(fail: Which[] = []) {
  const f = vi.fn(async (url: string | URL, init?: RequestInit) => {
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const which: Which = String(url).includes("wsearch") ? "medline" : String(url).includes("esearch") ? "esearch" : "efetch";
    if (fail.includes(which)) throw new DOMException("timed out", "TimeoutError");
    return which === "esearch" ? Response.json(esearch) : new Response(which === "medline" ? medline : efetch);
  });
  vi.stubGlobal("fetch", f);
  return f;
}
afterEach(() => vi.unstubAllGlobals());

describe("searchMedical", () => {
  it("parses both sources, strips tags, caps excerpts, keeps only trusted hosts", async () => {
    mockFetch();
    const [a, b, ...rest] = await searchMedical("anemia", "iron deficiency");
    expect(rest).toEqual([]);
    expect(a).toMatchObject({ title: "Anemia", url: "https://medlineplus.gov/anemia.html" });
    expect(a.excerpt).toContain("Anemia means low & weak blood.");
    expect(a.excerpt).not.toContain("<");
    expect(a.excerpt.length).toBeLessThanOrEqual(1500);
    expect(b).toEqual({ title: "Iron therapy review.", url: "https://pubmed.ncbi.nlm.nih.gov/123/", excerpt: "Aim text. End text." });
  });

  it.each<[Which[], number]>([
    [["medline"], 1],
    [["esearch"], 1],
    [["efetch"], 1],
    [["medline", "esearch"], 0],
  ])("returns what it has when %j fail", async (fail, count) => {
    mockFetch(fail);
    expect(await searchMedical("anemia", "iron")).toHaveLength(count);
  });

  it("never throws on bad status or garbage", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("oops", { status: 500 })));
    expect(await searchMedical("a", "b")).toEqual([]);
  });

  it("sends only the two search terms", async () => {
    const f = mockFetch();
    await searchMedical("anemia", "iron");
    const urls = f.mock.calls.map(([u]) => new URL(String(u)));
    expect(urls.map((u) => u.hostname).sort()).toEqual(["eutils.ncbi.nlm.nih.gov", "eutils.ncbi.nlm.nih.gov", "wsearch.nlm.nih.gov"]);
    const terms = urls.map((u) => u.searchParams.get("term")).filter(Boolean);
    expect(terms).toEqual(expect.arrayContaining(["anemia", "(iron) AND (review[pt] OR practice guideline[pt]) AND english[la]"]));
    const keys = urls.flatMap((u) => [...u.searchParams.keys()]);
    expect(new Set(keys)).toEqual(new Set(["db", "term", "retmax", "retmode", "sort", "id"]));
  });
});
