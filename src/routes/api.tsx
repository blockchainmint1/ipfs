import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/api")({
  head: () => ({
    meta: [
      { title: "Developer API — HME IPFS" },
      {
        name: "description",
        content:
          "How authorized apps upload, pin, and read files on the Honest Money Ecosystem IPFS node using app API keys.",
      },
      { property: "og:title", content: "Developer API — HME IPFS" },
      {
        property: "og:description",
        content:
          "How authorized apps upload, pin, and read files on the Honest Money Ecosystem IPFS node using app API keys.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApiDocsPage,
});

const GATEWAY = "https://node.ipfs.honest.money";
const API_BASE = "https://ipfs.honest.money";

function Code({ children }: { children: string }) {
  return (
    <pre className="mt-3 overflow-x-auto rounded-md border border-border bg-card p-4 font-mono text-xs leading-relaxed text-foreground">
      {children}
    </pre>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-8">
      <h2 className="text-xl font-semibold text-foreground">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function Endpoint({ method, path, note }: { method: string; path: string; note: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-2 rounded-md border border-border bg-card px-4 py-3">
      <span className="font-mono text-xs font-semibold text-primary">{method}</span>
      <span className="font-mono text-xs text-foreground">{path}</span>
      <span className="text-xs text-muted-foreground">— {note}</span>
    </div>
  );
}

function ApiDocsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <Link to="/" className="label-mono hover:text-primary">
          ← HME IPFS
        </Link>
        <h1 className="mt-4 text-3xl font-semibold">Developer API</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The Honest Money Ecosystem runs a private IPFS (kubo) node. Authorized apps can upload and
          pin files through the API and serve them through the gateway. Everything requires an app
          API key — there is no anonymous access.
        </p>

        <div className="mt-10 space-y-10">
          <Section id="keys" title="1. Get an app key">
            <p>
              Keys are created by an administrator on the App keys page of this control room. Each
              app gets its own key, shown once at creation. If a key is ever leaked or abused, the
              admin revokes it and issues a new one — no other app is affected.
            </p>
            <p>
              Keys look like <code className="font-mono text-foreground">hme_ipfs_…</code>. Treat
              them like passwords: keep them in server-side secrets, never commit them to a
              repository.
            </p>
            <p>New keys default to <strong className="text-foreground">Download only</strong>. Choose <strong className="text-foreground">Upload + download</strong> only for private server connections that save files. Existing keys keep their old permissions until an admin selects “Make download-only”; the key and existing playback URLs stay the same.</p>
          </Section>

          <Section id="auth" title="2. Authenticate">
            <p>Upload and pin requests require an upload + download key in the Authorization header. Gateway downloads accept any of these forms:</p>
            <Code>{`# Header (preferred — keeps the key out of URLs and logs)
Authorization: Bearer hme_ipfs_YOUR_KEY
X-Api-Key: hme_ipfs_YOUR_KEY

# Query parameter (for browser <video>/<img> tags that can't set headers)
${GATEWAY}/ipfs/<CID>?key=hme_ipfs_YOUR_KEY`}</Code>
            <p>
              Heads-up: anything loaded in a browser with <code className="font-mono text-foreground">?key=</code>{" "}
              exposes the key in the network tab. Use only a download-only key in public media URLs: anyone who copies it can download through your gateway, but cannot upload or pin. It is not restricted to a particular video. Keep upload keys private.
            </p>
          </Section>

          <Section id="upload" title="3. Upload a file">
            <Endpoint method="POST" path={`${API_BASE}/api/public/v1/upload`} note="add + pin a file" />
            <p>
              Multipart form with the file in a field named{" "}
              <code className="font-mono text-foreground">file</code>. Maximum 95 MB per upload. The
               streamed upload, including multipart data, must stay below 95 MiB. The file is added to the node and pinned; you get back its CID (CIDv1). Upload one file per request.
            </p>
            <Code>{`curl -X POST ${API_BASE}/api/public/v1/upload \\
  -H "Authorization: Bearer hme_ipfs_YOUR_KEY" \\
  -F "file=@video.mp4"

# → {"cid":"bafy…","size":12345678,"name":"video.mp4","pinned":true}`}</Code>
            <Code>{`const form = new FormData();
form.append("file", file);
const res = await fetch("${API_BASE}/api/public/v1/upload", {
  method: "POST",
  headers: { Authorization: \`Bearer \${process.env.IPFS_APP_KEY}\` },
  body: form,
});
const { cid } = await res.json();`}</Code>
          </Section>

          <Section id="pin" title="4. Pin an existing CID">
            <Endpoint method="POST" path={`${API_BASE}/api/public/v1/pin`} note="confirm an existing recursive pin on this node" />
            <p>
              This endpoint only confirms content already recursively pinned on this node. It never searches the IPFS network or pins an unknown CID, which can stall the node. For new content, upload the file instead. Send JSON with a <code className="font-mono text-foreground">cid</code> field.
            </p>
            <Code>{`curl -X POST ${API_BASE}/api/public/v1/pin \\
  -H "Authorization: Bearer hme_ipfs_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"cid":"bafy…"}'

# → {"cid":"bafy…","pinned":true}`}</Code>
          </Section>

          <Section id="read" title="5. Serve files through the gateway">
            <Endpoint method="GET" path={`${GATEWAY}/ipfs/<CID>`} note="fetch pinned content" />
            <p>
              Once pinned, content is served from the gateway. Every request needs a key — the
              gateway is not open to the public. Paths below a directory CID work too
              (e.g. <code className="font-mono text-foreground">/ipfs/&lt;CID&gt;/master.m3u8</code>).
            </p>
            <Code>{`# Server-side fetch (header keeps the key hidden)
curl -H "Authorization: Bearer hme_ipfs_YOUR_KEY" \\
  ${GATEWAY}/ipfs/bafy… -o video.mp4

# Browser playback / thumbnails (key in URL)
<video src="${GATEWAY}/ipfs/bafy…?key=hme_ipfs_YOUR_KEY" controls />`}</Code>
            <p>
              Tip: if your app builds gateway URLs in one helper function, add the key there once and
              every player, thumbnail, and playlist link is covered.
            </p>
            <p>For streamTXC, use a download-only key for playback URLs and a separate private upload key for saving files. Existing streamtxc.com/embed/… iframes do not need to change, and viewers do not need to sign in or enter a key. If an upload-capable key has already appeared in public links, replace it with a new download-only key and revoke the old one after updating playback.</p>
          </Section>

          <Section id="errors" title="6. Errors & limits">
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <code className="font-mono text-foreground">401</code> — missing, invalid, or revoked
                key.
              </li>
              <li>
                <code className="font-mono text-foreground">403</code> — a download-only key attempted to upload or pin.
              </li>
              <li>
                <code className="font-mono text-foreground">409</code> — CID is not already recursively pinned on this node; upload the file instead.
              </li>
              <li>
                <code className="font-mono text-foreground">413</code> — upload over the 95 MB limit.
                Split larger content (e.g. HLS segments) and pin the directory.
              </li>
              <li>
                <code className="font-mono text-foreground">502</code> — the node itself had a
                problem; retry, and ping an admin if it persists.
              </li>
            </ul>
            <p>
              Download-only keys can read through the gateway. Upload + download keys can also upload and pin. Neither kind can unpin or delete. Gateway keys are not file-specific; limiting downloads to locally stored files is a separate server setting. Usage (uploads, bytes, last-used) is tracked per key in the control room.
            </p>
          </Section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
