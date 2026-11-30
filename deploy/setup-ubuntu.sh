#!/usr/bin/env bash
# Install the Paya runtime on one Ubuntu VM. Does not clone or start the app.
set -euo pipefail

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run as root." >&2
  exit 1
fi

cd /tmp

export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y ca-certificates curl xz-utils gnupg debian-keyring debian-archive-keyring apt-transport-https python3 postgresql postgresql-contrib

if ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

if ! command -v node >/dev/null 2>&1 || [[ "$(node -p 'process.versions.node.split(".")[0]')" -lt 24 ]]; then
  NODE_VERSION="$(curl -fsSL https://nodejs.org/dist/index.json | python3 -c 'import json,sys; rels=json.load(sys.stdin); print(next(r["version"].lstrip("v") for r in rels if r["version"].startswith("v24.")))')"
  curl -fsSL "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz" -o /tmp/node.tar.xz
  tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
  rm -f /tmp/node.tar.xz
fi

if ! command -v caddy >/dev/null 2>&1; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  apt-get update
  apt-get install -y caddy
fi

if ! id paya >/dev/null 2>&1; then
  useradd --system --home-dir /opt/paya --create-home --shell /usr/sbin/nologin paya
fi
install -d -o paya -g paya /opt/paya /opt/paya/app

if [[ ! -f /etc/paya.env ]]; then
  DB_PASSWORD="$(openssl rand -hex 24)"
  if [[ "$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = 'paya'")" == "1" ]]; then
    sudo -u postgres psql -v ON_ERROR_STOP=1 -c "ALTER ROLE paya WITH LOGIN PASSWORD '${DB_PASSWORD}'"
  else
    sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE ROLE paya LOGIN PASSWORD '${DB_PASSWORD}'"
  fi
  if [[ "$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'paya'")" != "1" ]]; then
    sudo -u postgres createdb --owner=paya paya
  fi
  umask 027
  cat > /etc/paya.env <<ENV
NODE_ENV=production
HOSTNAME=127.0.0.1
PORT=3000
DATABASE_URL=postgresql://paya:${DB_PASSWORD}@127.0.0.1:5432/paya
AUTH_URL=
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
ENV
  chown root:paya /etc/paya.env
  chmod 640 /etc/paya.env
  umask 022
fi

sudo -u postgres psql -c "ALTER SYSTEM SET listen_addresses = 'localhost'"
systemctl reload postgresql || systemctl restart postgresql

cat > /etc/systemd/system/paya.service <<'UNIT'
[Unit]
Description=Paya worship app
After=network.target postgresql.service

[Service]
Type=simple
User=paya
Group=paya
WorkingDirectory=/opt/paya/app
EnvironmentFile=/etc/paya.env
ExecStart=/usr/local/bin/npm run start -- -H 127.0.0.1 -p 3000
Restart=on-failure
RestartSec=3
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload

cat > /etc/caddy/Caddyfile <<'CADDY'
payaworship.r-e.kr {
	reverse_proxy 127.0.0.1:3000
}

http://8.229.226.170 {
	redir https://payaworship.r-e.kr{uri} permanent
}
CADDY
systemctl enable caddy
systemctl reload caddy || systemctl restart caddy

echo "Runtime ready. Node $(node -v). App directory /opt/paya/app is empty until the repo is cloned."
