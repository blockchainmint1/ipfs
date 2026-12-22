# HME IPFS

Build an admin-only control room called HME IPFS for our IPFS storage box at node.ipfs.honest.money, which runs IPFS (kubo). Turn on Lovable Cloud. The site must have sign-in, and only admins can see anything — everyone else gets a lock screen. Pages: an Overview (node reachability, total pins, repo size, free disk), a Pin browser (search, thumbnails where possible, file type, size, and pin status; page through 3,000+ pins), a Health monitor (pin checks against both this node and the Pinata gateway, with anything missing flagged), and a Settings page for the node's API endpoint and read credentials, stored as secrets. It talks to the node over its IPFS HTTP API only

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://ipfs.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f20d1791-d38d-4742-9c64-edfef9f13800).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
