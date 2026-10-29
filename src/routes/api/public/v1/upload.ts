import { createFileRoute } from "@tanstack/react-router";
import { kuboRaw } from "@/lib/kubo";
import { corsPreflight, json, MAX_UPLOAD_BYTES, verifyAppKey } from "@/lib/public-api";

// POST multipart/form-data with a "file" field + "Authorization: Bearer hme_ipfs_..."
// Adds the file to the node, pins it, returns its CID.
export const Route = createFileRoute("/api/public/v1/upload")({
  server: {
    handlers: {
      OPTIONS: async () => corsPreflight(),
      POST: async ({ request }) => {
        const auth = await verifyAppKey(request);
        if ("error" in auth) return auth.error;
        const len = Number(request.headers.get("content-length") ?? 0);
        if (len > MAX_UPLOAD_BYTES) return json({ error: "File too large (max 95 MB)" }, 413);

        let file: File;
        try {
          const form = await request.formData();
          const f = form.get("file");
          if (!(f instanceof File)) return json({ error: 'Send the file in a form field named "file"' }, 400);
          file = f;
        } catch {
          return json({ error: "Expected multipart/form-data" }, 400);
        }
        if (file.size > MAX_UPLOAD_BYTES) return json({ error: "File too large (max 95 MB)" }, 413);

        try {
          const body = new FormData();
          body.append("file", file, file.name || "file");
          const res = await kuboRaw("add", { pin: "true", "cid-version": "1", quieter: "true" }, 120000, body);
          const out = (await res.text()).trim().split("\n").pop() ?? "{}";
          const { Hash, Size } = JSON.parse(out) as { Hash: string; Size: string };
          await auth.admin.from("api_uploads").insert({
            api_key_id: auth.key.id,
            cid: Hash,
            file_name: file.name || null,
            size_bytes: file.size,
          });
          await auth.admin
            .from("api_keys")
            .update({
              last_used_at: new Date().toISOString(),
              upload_count: auth.key.upload_count + 1,
              bytes_uploaded: Number(auth.key.bytes_uploaded) + file.size,
            })
            .eq("id", auth.key.id);
          return json({ cid: Hash, size: Number(Size) || file.size, name: file.name, pinned: true });
        } catch (e) {
          return json({ error: `Node error: ${(e as Error).message}` }, 502);
        }
      },
    },
  },
});
