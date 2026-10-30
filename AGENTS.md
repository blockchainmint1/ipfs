<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- API key access modes are validated server-side: download keys authorize only gateway reads, upload keys retain read/add/pin access; default new keys to download and preserve existing modes until an admin changes them.
- Pin column sorting is client-side over the current page, using shared cached detail queries; avoid fetching metadata for the entire node just to sort a displayed page.
- Gateway forward authentication uses the immutable published application origin, never a hostname served by the gateway Caddyfile, to prevent recursive authentication; gateway installation must roll back if local denial checks fail.
- All IPFS node access goes through the kubo HTTP API in `src/lib/kubo.ts`, called only from admin-gated server functions (`src/lib/ipfs.functions.ts` + `requireAdmin`) — node credentials must never reach the browser.
- Node endpoint/credentials are project secrets (IPFS_API_URL, IPFS_API_USERNAME/PASSWORD or IPFS_API_TOKEN, optional PINATA_GATEWAY_URL), not DB rows — user requirement.
- Admin access = row in `user_roles` (role admin); the first account ever created becomes admin via trigger; non-admins see a lock screen in `_authenticated/route.tsx`.
- Outside apps upload/pin via /api/public/v1/{upload,pin} with app keys (stored only as SHA-256 hashes in `api_keys`); the node login allows read + add/pin only, never unpin/delete.
- Health check results persist in `pin_health` (one row per CID, upserted) so history survives reloads.
- HME SSO callbacks verify HMAC, issuer, site, expiry, one-use browser state and persisted nonce before issuing a local auth session; permanent member UUID mappings are server-only, and existing accounts require local ownership proof before linking. This preserves role checks without trusting email as identity.
- Pinata mirror copies files by downloading from the Pinata gateway, re-adding with pin=false, and pinning only when the node reproduces the exact CID; never call kubo pin/add for content that isn't local, because a pending network pin holds kubo's pin lock and freezes pin/ls for the whole app.
