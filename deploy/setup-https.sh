#!/bin/bash
# One-time HTTPS setup. Run as root from this directory after setup-server.sh.
# Caddy gets and renews the certificate and forwards requests to the app container.
set -euo pipefail
install -m 755 deploy-t3-web /usr/local/bin/deploy-t3-web
install -d -m 755 /etc/caddy
install -m 644 Caddyfile /etc/caddy/Caddyfile
docker network inspect web >/dev/null 2>&1 || docker network create web >/dev/null
# A container started before this setup is not on the network yet.
if docker inspect t3-web >/dev/null 2>&1; then
  docker network connect web t3-web 2>/dev/null || true
fi
if docker inspect caddy >/dev/null 2>&1; then
  docker restart caddy >/dev/null
else
  docker run -d --name caddy --restart unless-stopped --network web \
    -p 80:80 -p 443:443 --memory 200m \
    --cap-drop ALL --cap-add NET_BIND_SERVICE --security-opt no-new-privileges \
    --log-opt max-size=10m --log-opt max-file=3 \
    -v /etc/caddy:/etc/caddy:ro -v caddy_data:/data -v caddy_config:/config \
    caddy:2 >/dev/null
fi
