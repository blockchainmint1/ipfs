import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HME IPFS — Control Room" },
      { name: "description", content: "Admin control room for the Honest Money IPFS storage node." },
      { property: "og:title", content: "HME IPFS — Control Room" },
      { property: "og:description", content: "Admin control room for the Honest Money IPFS storage node." },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/overview" });
  },
});
