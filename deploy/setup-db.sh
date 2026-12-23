#!/bin/bash
# One-time database setup. Run as root from this directory after setup-https.sh.
# Starts Postgres as the container "db", which only containers on the network
# "web" can reach, and adds the app's settings to /etc/t3-web.env.
set -euo pipefail
umask 077
env_file=/etc/t3-web.env
site=https://funforge.duckdns.org

if ! docker inspect db >/dev/null 2>&1; then
  if docker volume inspect db_data >/dev/null 2>&1; then
    echo "The volume db_data exists without a container. Not touching it." >&2
    exit 1
  fi
  password=$(openssl rand -hex 24)
  secret=$(openssl rand -hex 32)
  touch "$env_file"
  sed -i -E '/^(DATABASE_URL|BETTER_AUTH_SECRET|BETTER_AUTH_URL|SITE_PASSWORD)=/d' "$env_file"
  cat >> "$env_file" <<EOF
DATABASE_URL=postgres://funforge:$password@db:5432/funforge
BETTER_AUTH_SECRET=$secret
BETTER_AUTH_URL=$site
EOF
  # Settings for a server with 1 GB of memory
  docker run -d --name db --restart unless-stopped --network web \
    --memory 200m --shm-size 64m --security-opt no-new-privileges \
    --log-opt max-size=10m --log-opt max-file=3 \
    -v db_data:/var/lib/postgresql \
    -e POSTGRES_USER=funforge -e POSTGRES_DB=funforge -e POSTGRES_PASSWORD="$password" \
    postgres:18-alpine \
    -c shared_buffers=32MB -c max_connections=20 -c work_mem=2MB \
    -c maintenance_work_mem=32MB -c max_parallel_workers=0 >/dev/null
fi

for _ in $(seq 60); do
  docker exec db pg_isready -q -h 127.0.0.1 -U funforge && ready=1 && break
  sleep 1
done
[ -n "${ready:-}" ] || { echo "Postgres does not answer" >&2; exit 1; }

install -d -m 700 /var/backups/funforge
install -m 755 backup-db /etc/cron.daily/funforge-backup
echo "Database is ready"
