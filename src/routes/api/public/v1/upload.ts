import { createFileRoute } from "@tanstack/react-router";
import { corsPreflight } from "@/lib/public-api";
import { handlePublicUpload } from "@/lib/public-upload";

// POST multipart/form-data with a "file" field + "Authorization: Bearer hme_ipfs_..."
// Adds the file to the node, pins it, returns its CID.
export const Route = createFileRoute("/api/public/v1/upload")({
  server: {
    handlers: {
      OPTIONS: async () => corsPreflight(),
      POST: async ({ request }) => handlePublicUpload(request),
    },
  },
});
