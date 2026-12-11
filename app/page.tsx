import Upload from "./upload";

export default function Home() {
  return (
    <main style={{ maxWidth: 560, margin: "4rem auto", padding: "0 1rem" }}>
      <h1>Eva</h1>
      <p>
        Eva explains your medical reports in plain language. It is not medical
        advice.
      </p>
      <Upload />
    </main>
  );
}
