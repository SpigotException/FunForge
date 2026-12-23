#!/bin/bash
# One-time server setup. Run as root from this directory: setup-server.sh <deploy-public-key-file>
set -euo pipefail
pub=$(cat "$1")
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
install -d -o deploy -g deploy -m 755 /srv/t3-web /srv/t3-web/releases
install -m 755 deploy-t3-web /usr/local/bin/deploy-t3-web
install -m 644 t3-web.service /etc/systemd/system/t3-web.service
install -d -o deploy -g deploy -m 700 /home/deploy/.ssh
printf 'restrict,command="/usr/local/bin/deploy-t3-web" %s\n' "$pub" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys
echo 'deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart t3-web.service' > /etc/sudoers.d/t3-web.tmp
chmod 440 /etc/sudoers.d/t3-web.tmp
visudo -cf /etc/sudoers.d/t3-web.tmp
mv /etc/sudoers.d/t3-web.tmp /etc/sudoers.d/t3-web
systemctl daemon-reload
systemctl enable t3-web.service
