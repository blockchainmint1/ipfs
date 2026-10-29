import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/SiteFooter";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy — HME IPFS" },
      { name: "description", content: "How HME IPFS handles your information." },
      { property: "og:title", content: "Privacy — HME IPFS" },
      { property: "og:description", content: "How HME IPFS handles your information." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <LegalPage title="Privacy">
      <p>We store only what's needed to sign you in: your email address and login details. We also keep the results of pin health checks.</p>
      <p>Node credentials are stored as encrypted secrets and are never shown in the browser.</p>
      <p>We don't sell or share your information. Questions? Reach out through honest.money.</p>
    </LegalPage>
  ),
});
