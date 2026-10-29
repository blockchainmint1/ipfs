# Roadmap
- [x] HME IPFS control room: sign-in, admin lock, Overview, Pins, Health, Settings
- [x] Copy/paste server script to create a login for the node API (scripts/setup-ipfs-api-login.sh)
- [x] App keys: admins issue/revoke keys; authorized apps upload + pin to the node via a public endpoint
- [ ] Bobby runs the script on the server, then saves URL/username/password in the secure form (blocked on Bobby)
- [x] Switch sign-in to Honest Money SSO using the saved HME_ECOSYSTEM key and confirmed site code ipfs; preserve admin checks. Sign-in page, start redirect, invalid-ticket rejection and seven tests verified.
- [ ] Complete a real Honest Money member sign-in after publication (blocked: no Honest Money member session available for testing; external sign-in page timed out).
