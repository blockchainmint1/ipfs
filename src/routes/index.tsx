import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFooter } from "@/components/SiteFooter";

const TITLE = "HME IPFS — Permanent, verifiable storage for Honest Money";
const DESC =
  "What IPFS is, how content addressing works, and why the Honest Money Ecosystem runs its own IPFS node for files that can't be quietly changed or taken down.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

const steps = [
  {
    n: "01",
    t: "Fingerprint the file",
    d: "When a file is added, IPFS runs it through a cryptographic hash. The result — a CID like bafy… — is unique to those exact bytes. Change one pixel and you get a different CID.",
  },
  {
    n: "02",
    t: "Split into blocks",
    d: "Large files are chopped into small blocks, each with its own fingerprint, linked together in a tree. Identical blocks are stored once, and pieces can come from many places at once.",
  },
  {
    n: "03",
    t: "Announce to the network",
    d: "The node tells the network “I have this CID.” Anyone looking for it can find who holds it through a shared directory (the DHT) — no central server required.",
  },
  {
    n: "04",
    t: "Fetch and verify",
    d: "A requester downloads blocks from whoever has them and re-checks every fingerprint. If anything was tampered with, it simply doesn't match — so you never have to trust the source.",
  },
];

const whys = [
  { t: "Tamper-proof by design", d: "The link is the fingerprint. A file can't be swapped behind the same address — the math won't allow it." },
  { t: "No single point of failure", d: "Any node holding a copy can serve it. Pinata going down, or a host deleting an account, doesn't erase the content." },
  { t: "Censorship-resistant", d: "There's no one URL to block. As long as one copy is pinned somewhere, the file can be found and verified." },
  { t: "Ownership you can prove", d: "Our own node means our videos, records and assets live on hardware we control — not rented space that can change its terms." },
];

function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="font-mono text-sm tracking-widest text-primary">HME / IPFS</span>
        <Link to="/auth" className="rounded-md border border-border px-4 py-2 font-mono text-xs hover:border-primary hover:text-primary">
          Admin sign in →
        </Link>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-20 pt-12">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">InterPlanetary File System</p>
        <h1 className="mt-4 max-w-4xl text-4xl font-semibold leading-tight md:text-6xl">
          Find files by <span className="text-primary">what they are</span>, not where they live.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          The regular web points to a location — a server that can go offline, get hacked, or quietly change what it serves.
          IPFS points to the content itself, so a link always means exactly one file, forever.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-card p-6">
            <p className="font-mono text-xs text-muted-foreground">Old web · location</p>
            <p className="mt-3 break-all font-mono text-sm">https://some-server.com/videos/episode-12.mp4</p>
            <p className="mt-3 text-sm text-muted-foreground">“Ask that one server for whatever it has at that spot today.”</p>
          </div>
          <div className="rounded-lg border border-primary/50 bg-card p-6">
            <p className="font-mono text-xs text-primary">IPFS · content</p>
            <p className="mt-3 break-all font-mono text-sm">ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi</p>
            <p className="mt-3 text-sm text-muted-foreground">“Get me the file with this exact fingerprint, from anyone who has it.”</p>
          </div>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">How it works</p>
          <h2 className="mt-3 text-3xl font-semibold">Four steps, no middleman</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-4">
            {steps.map((s) => (
              <li key={s.n} className="rounded-lg border border-border bg-card p-5">
                <span className="font-mono text-2xl text-primary">{s.n}</span>
                <h3 className="mt-3 font-semibold">{s.t}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 rounded-lg border border-border bg-card p-6">
            <h3 className="font-semibold">What's “pinning”?</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Nodes clean out files they don't need. Pinning tells a node “keep this permanently.” A file stays available as
              long as at least one node pins it — which is exactly what our node does for everything in the Honest Money Ecosystem,
              with Pinata as a second copy.
            </p>
          </div>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">Why it matters</p>
          <h2 className="mt-3 text-3xl font-semibold">Honest money needs honest storage</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {whys.map((w) => (
              <div key={w.t} className="border-l-2 border-primary pl-5">
                <h3 className="font-semibold">{w.t}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{w.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-6 py-16">
          <div>
            <h2 className="text-2xl font-semibold">Building an app on HME?</h2>
            <p className="mt-2 text-muted-foreground">Approved apps can upload, pin and serve files through our node with an app key.</p>
          </div>
          <Link to="/api" className="rounded-md bg-primary px-5 py-3 font-mono text-sm text-primary-foreground hover:opacity-90">
            Read the developer API →
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
