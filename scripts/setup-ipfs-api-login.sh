#!/usr/bin/env bash
# Puts a password-protected door (read + add/pin only; no delete/unpin) in front of the IPFS (kubo) API.
# Run as root on the IPFS server. Requires: Ubuntu/Debian, kubo API on 127.0.0.1:5001,
# DNS for the domain below pointing at this server.
set -euo pipefail
DOMAIN="node.ipfs.honest.money"
API_USER="hme-control-room"

echo "== Checking the IPFS API is running locally =="
curl -s -X POST http://127.0.0.1:5001/api/v0/version || { echo "STOP: IPFS API not answering on 127.0.0.1:5001. Send this message to Lovable."; exit 1; }
echo

if grep -rqs "server_name.*$DOMAIN" /etc/nginx/sites-enabled/ 2>/dev/null && [ ! -f /etc/nginx/sites-available/hme-ipfs-api ]; then
  echo "STOP: nginx already has a site for $DOMAIN. Send this message to Lovable so we can merge safely."; exit 1
fi

echo "== Installing nginx, password tool, and free HTTPS certificates =="
apt-get update -y
apt-get install -y nginx apache2-utils certbot python3-certbot-nginx

API_PASS="$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-28)"
htpasswd -bc /etc/nginx/.hme-ipfs-api "$API_USER" "$API_PASS"

cat > /etc/nginx/sites-available/hme-ipfs-api <<NGINX
server {
  listen 80;
  server_name $DOMAIN;
  # Only these read-only API calls are allowed through.
  location ~ ^/api/v0/(version|id|repo/stat|pin/ls|files/stat|cat|add|pin/add)\$ {
    auth_basic "HME IPFS";
    auth_basic_user_file /etc/nginx/.hme-ipfs-api;
    proxy_pass http://127.0.0.1:5001;
    proxy_set_header Host 127.0.0.1:5001;
    proxy_set_header Origin "";
    proxy_read_timeout 120s;
    client_max_body_size 100m;
  }
  location / { return 404; }
}
NGINX
ln -sf /etc/nginx/sites-available/hme-ipfs-api /etc/nginx/sites-enabled/hme-ipfs-api
nginx -t && systemctl reload nginx

echo "== Getting an HTTPS certificate =="
certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect

echo "== Testing the protected door =="
curl -s -X POST -u "$API_USER:$API_PASS" "https://$DOMAIN/api/v0/version"; echo
echo
echo "=============================================="
echo " SAVE THESE in the HME IPFS app's secure form:"
echo "   IPFS_API_URL      = https://$DOMAIN"
echo "   IPFS_API_USERNAME = $API_USER"
echo "   IPFS_API_PASSWORD = $API_PASS"
echo " (The password is shown only once. Don't paste it into chat.)"
echo "=============================================="
