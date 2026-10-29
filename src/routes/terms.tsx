import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/SiteFooter";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms — HME IPFS" },
      { name: "description", content: "Terms of use for the HME IPFS control room." },
      { property: "og:title", content: "Terms — HME IPFS" },
      { property: "og:description", content: "Terms of use for the HME IPFS control room." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <LegalPage title="Terms of Use">
      <p>HME IPFS is a private administration tool for the Honest Money Ecosystem's IPFS storage node. Access is limited to authorized administrators.</p>
      <p>By signing in you agree to use this tool only for legitimate operation of the node, not to attempt to bypass access controls, and to keep your credentials private.</p>
      <p>The tool is provided as-is. Content stored on IPFS is public by nature once shared; administrators are responsible for what they pin.</p>
    </LegalPage>
  ),
});
