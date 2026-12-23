#!/bin/bash
# One-time server setup. Run as root from this directory: setup-server.sh <deploy-public-key-file>
set -euo pipefail
pub=$(cat "$1")
command -v docker >/dev/null || { apt-get update -q && apt-get install -yq docker.io; }
systemctl enable --now docker
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
install -m 755 deploy-t3-web /usr/local/bin/deploy-t3-web
install -d -o deploy -g deploy -m 700 /home/deploy/.ssh
printf 'restrict,command="sudo -n /usr/local/bin/deploy-t3-web" %s\n' "$pub" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys
echo 'deploy ALL=(root) NOPASSWD: /usr/local/bin/deploy-t3-web ""' > /etc/sudoers.d/t3-web.tmp
chmod 440 /etc/sudoers.d/t3-web.tmp
visudo -cf /etc/sudoers.d/t3-web.tmp
mv /etc/sudoers.d/t3-web.tmp /etc/sudoers.d/t3-web
