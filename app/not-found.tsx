import Link from "next/link";
import { COPY } from "@/lib/copy";
import Eva from "./eva";

// Rendered on the server, which cannot know the session's language: show both.
export default function NotFound() {
  return (
    <main className="page">
      <div className="status">
        <Eva size={96} />
        <h1 className="status-msg">{COPY.en.notFound}</h1>
        <p className="status-msg" lang="hi">{COPY.hi.notFound}</p>
        <Link className="btn" href="/">
          {COPY.en.goHome}&nbsp;·&nbsp;<span lang="hi">{COPY.hi.goHome}</span>
        </Link>
      </div>
    </main>
  );
}
