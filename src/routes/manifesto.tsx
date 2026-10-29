import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/SiteFooter";

export const Route = createFileRoute("/manifesto")({
  head: () => ({
    meta: [
      { title: "Manifesto — HME IPFS" },
      { name: "description", content: "Why the Honest Money Ecosystem runs its own IPFS storage." },
      { property: "og:title", content: "Manifesto — HME IPFS" },
      { property: "og:description", content: "Why the Honest Money Ecosystem runs its own IPFS storage." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <LegalPage title="Manifesto">
      <p>Honest money needs honest infrastructure. We run our own storage so the records, media and tools of our community don't depend on anyone's permission.</p>
      <p>Content-addressed storage means a file is identified by what it is, not where it sits. Nobody can quietly swap it out.</p>
      <p>We pin what matters, we check that it's still there, and we keep a second copy elsewhere — because trust is verified, not assumed.</p>
      <p>
        Read the full Honest Money manifesto at{" "}
        <a className="text-primary hover:underline" href="https://honest.money/manifesto" target="_blank" rel="noreferrer">honest.money</a>.
      </p>
    </LegalPage>
  ),
});
