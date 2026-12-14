import type { Source } from "./schema";

export type Found = Source & { excerpt: string };

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&", nbsp: " " };
const unescape = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? all;
    const code = Number(e[1].toLowerCase() === "x" ? `0${e.slice(1)}` : e.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
const strip = (s: string) => s.replace(/<[^>]*>/g, " ");
const tidy = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 1500);

async function get(url: string, params: Record<string, string>): Promise<Response> {
  const res = await fetch(`${url}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error("search failed");
  return res;
}

// shortcut: regex XML parsing of two fixed NLM formats; use an XML parser if more fields are needed.
async function medlinePlus(term: string): Promise<Found[]> {
  const res = await get("https://wsearch.nlm.nih.gov/ws/query", { db: "healthTopics", term, retmax: "2" });
  return [...(await res.text()).matchAll(/<document\b[^>]*\burl="([^"]*)"[^>]*>([\s\S]*?)<\/document>/g)]
    .slice(0, 2)
    .flatMap(([, rawUrl, body]) => {
      const url = unescape(rawUrl);
      // Content is HTML escaped inside XML: unescape, drop tags, then unescape the HTML's own entities.
      const field = (name: string) => {
        const m = body.match(new RegExp(`<content name="${name}">([\\s\\S]*?)</content>`));
        return tidy(unescape(strip(unescape(m?.[1] ?? ""))).replace(/\s+([.,])/g, "$1"));
      };
      const title = field("title");
      return url.startsWith("https://medlineplus.gov/") && title ? [{ title, url, excerpt: field("FullSummary") }] : [];
    });
}

async function pubMed(research: string): Promise<Found[]> {
  const base = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
  const search = await get(`${base}/esearch.fcgi`, {
    db: "pubmed",
    retmode: "json",
    sort: "relevance",
    retmax: "3",
    term: `(${research}) AND (review[pt] OR practice guideline[pt]) AND english[la]`,
  });
  const ids: string[] = ((await search.json()).esearchresult?.idlist ?? []).filter((id: string) => /^\d+$/.test(id));
  if (!ids.length) return [];
  const res = await get(`${base}/efetch.fcgi`, { db: "pubmed", retmode: "xml", id: ids.slice(0, 3).join(",") });
  // Inline tags like <i> are removed without a space so words stay whole.
  const plain = (s: string) => tidy(unescape(s.replace(/<[^>]*>/g, "")));
  return [...(await res.text()).matchAll(/<PubmedArticle>([\s\S]*?)<\/PubmedArticle>/g)].slice(0, 3).flatMap(([, a]) => {
    const pmid = a.match(/<PMID\b[^>]*>(\d+)<\/PMID>/)?.[1];
    const title = plain(a.match(/<ArticleTitle\b[^>]*>([\s\S]*?)<\/ArticleTitle>/)?.[1] ?? "");
    if (!pmid || !title) return [];
    const abstract = [...a.matchAll(/<AbstractText\b[^>]*>([\s\S]*?)<\/AbstractText>/g)].map((m) => m[1]).join(" ");
    return [{ title, url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`, excerpt: plain(abstract) }];
  });
}

// Never throws. Only these two terms leave the server.
export async function searchMedical(topic: string, research: string): Promise<Found[]> {
  const [a, b] = [topic.trim().slice(0, 200), research.trim().slice(0, 200)];
  const results = await Promise.allSettled([a ? medlinePlus(a) : [], b ? pubMed(b) : []]);
  return results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
}
