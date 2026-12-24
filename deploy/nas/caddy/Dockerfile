# Caddy with the DuckDNS module. It proves with a DNS entry that the domain is
# ours, so the NAS gets a certificate without being reachable from outside.
FROM caddy:2-builder AS build
RUN xcaddy build --with github.com/caddy-dns/duckdns

FROM caddy:2-alpine
COPY --from=build /usr/bin/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
