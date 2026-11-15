import { createFileRoute } from "@tanstack/react-router";
import { corsPreflight } from "@/lib/public-api";
import { handlePublicPin } from "@/lib/public-pin";

// POST JSON {"cid":"..."} + "Authorization: Bearer hme_ipfs_..." — pins an existing CID.
export const Route = createFileRoute("/api/public/v1/pin")({
  server: {
    handlers: {
      OPTIONS: async () => corsPreflight(),
      POST: async ({ request }) => handlePublicPin(request),
    },
  },
});
