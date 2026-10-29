# Roadmap
- [ ] Add clickable CID, Type, Size, and Status sorting for the displayed pin page; verify with real pins.
- [x] HME IPFS control room: sign-in, admin lock, Overview, Pins, Health, Settings
- [x] Copy/paste server script to create a login for the node API (scripts/setup-ipfs-api-login.sh)
- [x] App keys: admins issue/revoke keys; authorized apps upload + pin to the node via a public endpoint
- [x] Bobby ran the node-login script and saved URL/username/password; node accepted the login.
- [x] Correct gateway lock configuration; six local Caddy checks passed for missing, wrong, and valid keys; provide replacement command.
- [ ] Activate gateway lock on Bobby's server and verify a real streamTXC file (blocked on server execution and app-key check).
- [x] Switch sign-in to Honest Money SSO using the saved HME_ECOSYSTEM key and confirmed site code ipfs; preserve admin checks. Sign-in page, start redirect, invalid-ticket rejection and seven tests verified.
- [ ] Complete a real Honest Money member sign-in after publication (blocked: no Honest Money member session available for testing; external sign-in page timed out).
