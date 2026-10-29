#!/usr/bin/env bash
# Locks the public IPFS gateway behind HME app keys (checked by the control room).
set -euo pipefail
CF=/etc/caddy/Caddyfile
HASH_LINE=$(grep -E '^\s*hme-control-room\s+\$2' "$CF" | head -1 | sed -E 's/^\s+//')
if [ -z "$HASH_LINE" ]; then echo "Could not find the hme-control-room login in $CF - nothing changed."; exit 1; fi
cp "$CF" "$CF.bak-$(date +%s)"
cat > /tmp/Caddyfile.new <<EOF
(gateway_locked) {
  @open method OPTIONS
  handle @open {
    header Access-Control-Allow-Origin *
    header Access-Control-Allow-Headers "authorization, x-api-key"
    respond 204
  }
  handle {
    forward_auth https://ipfs.honest.money {
      uri /api/public/v1/gateway-auth
      header_up Host ipfs.honest.money
      copy_headers
    }
    reverse_proxy 127.0.0.1:8080
  }
}

node.ipfs.honest.money {
  encode gzip
  @api path /api/v0/version /api/v0/id /api/v0/repo/stat /api/v0/pin/ls /api/v0/files/stat /api/v0/cat /api/v0/add /api/v0/pin/add
  handle @api {
    basicauth {
      $HASH_LINE
    }
    request_body {
      max_size 100MB
    }
    reverse_proxy 127.0.0.1:5001 {
      header_up -Origin
      header_up Host 127.0.0.1:5001
    }
  }
  @otherapi path /api/*
  handle @otherapi {
    respond "Forbidden" 403
  }
  import gateway_locked
}

ipfs.honest.money {
  encode gzip
  import gateway_locked
}
EOF
if caddy validate --adapter caddyfile --config /tmp/Caddyfile.new >/dev/null 2>&1; then
  cp /tmp/Caddyfile.new "$CF" && systemctl reload caddy
  sleep 2
  CODE=$(curl -s -o /dev/null -w "%{http_code}" https://node.ipfs.honest.money/ipfs/bafkqaaa)
  echo "======================================"
  echo "Gateway locked. Test without a key returned: $CODE (401 = locked, good)"
  echo "======================================"
else
  echo "New config failed the safety check - your old setup was left untouched."
  caddy validate --adapter caddyfile --config /tmp/Caddyfile.new || true
fi
