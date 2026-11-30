#!/usr/bin/env bash
# Run on the Azure Ubuntu VM: sudo bash setup-livecast-turn.sh PUBLIC_IPV4
set -euo pipefail
umask 077
if [[ $EUID -ne 0 ]]; then echo 'Use sudo bash setup-livecast-turn.sh PUBLIC_IPV4'; exit 1; fi
PUBLIC_IP=${1:?Pass the Azure VM public IPv4 address}
python3 -c 'import ipaddress,sys; a=ipaddress.IPv4Address(sys.argv[1]); assert a.is_global, "Expected public IPv4"' "$PUBLIC_IP"
PRIVATE_IP=$(ip -4 route get 1.1.1.1 | awk '{for(i=1;i<=NF;i++) if($i=="src") {print $(i+1); exit}}')
test -n "$PRIVATE_IP"
systemctl cat livecast >/dev/null
if [[ -f /etc/turnserver.conf ]] && grep -Eq '^[[:space:]]*(use-auth-secret|lt-cred-mech|user=)' /etc/turnserver.conf && [[ ! -f /etc/livecast-turn.env ]]; then
  echo 'Existing custom TURN configuration found. Review it before running this installer.'; exit 1
fi
apt-get update
apt-get install -y coturn openssl
STAMP=$(date +%Y%m%d-%H%M%S)
if [[ -f /etc/turnserver.conf ]]; then cp -a /etc/turnserver.conf "/etc/turnserver.conf.backup-$STAMP"; fi
TURN_SECRET=$(openssl rand -hex 32)
cat > /etc/turnserver.conf <<EOF
listening-port=3478
listening-ip=0.0.0.0
relay-ip=$PRIVATE_IP
external-ip=$PUBLIC_IP/$PRIVATE_IP
min-port=49160
max-port=49200
fingerprint
use-auth-secret
static-auth-secret=$TURN_SECRET
realm=livecast
server-name=livecast
no-cli
no-tls
no-dtls
no-multicast-peers
denied-peer-ip=0.0.0.0-0.255.255.255
denied-peer-ip=10.0.0.0-10.255.255.255
denied-peer-ip=127.0.0.0-127.255.255.255
denied-peer-ip=169.254.0.0-169.254.255.255
denied-peer-ip=172.16.0.0-172.31.255.255
denied-peer-ip=192.168.0.0-192.168.255.255
denied-peer-ip=::1
user-quota=12
total-quota=120
syslog
EOF
# coturn drops privileges to turnserver on Ubuntu; allow it to read configuration.
chown root:turnserver /etc/turnserver.conf
chmod 640 /etc/turnserver.conf
cat > /etc/livecast-turn.env <<EOF
LIVECAST_TURN_URLS=turn:$PUBLIC_IP:3478?transport=udp,turn:$PUBLIC_IP:3478?transport=tcp
LIVECAST_TURN_SECRET=$TURN_SECRET
EOF
chmod 600 /etc/livecast-turn.env
mkdir -p /etc/systemd/system/livecast.service.d
printf '[Service]\nEnvironmentFile=/etc/livecast-turn.env\n' > /etc/systemd/system/livecast.service.d/90-turn.conf
chmod 644 /etc/systemd/system/livecast.service.d/90-turn.conf
if [[ -f /etc/default/coturn ]]; then
  if grep -q '^TURNSERVER_ENABLED=' /etc/default/coturn; then
    sed -i 's/^TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn
  else printf '\nTURNSERVER_ENABLED=1\n' >> /etc/default/coturn; fi
fi
if command -v ufw >/dev/null && ufw status | grep -q '^Status: active'; then
  ufw allow 3478/udp
  ufw allow 3478/tcp
  ufw allow 49160:49200/udp
fi
systemctl daemon-reload
systemctl enable coturn
systemctl restart coturn
systemctl restart livecast
systemctl is-active coturn livecast
echo 'Next: Azure NSG inbound Allow TCP 3478, UDP 3478, UDP 49160-49200.'
echo 'Refresh BOTH host and viewer, sign in again, create a NEW room, test different networks.'
echo 'This installer uses TURN UDP/TCP 3478. Networks blocking that port may need a separately configured TURN/TLS 443 endpoint.'
