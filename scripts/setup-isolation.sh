#!/usr/bin/env bash
#
# One-time server setup: let the programs that open documents be isolated
# (packages/analyzer/src/sandbox.ts, docs/runbook.md § 2.3).
#
#   sudo bash scripts/setup-isolation.sh
#
# Installs bubblewrap, and, where Ubuntu restricts what it needs (24.04 and
# later), loads Ubuntu's own AppArmor profile for it. The restriction itself
# stays on for every other program. Safe to run again. No restart needed: the
# API notices within a minute.
#
# The profile is taken OUT of the `apparmor-profiles` package instead of
# installing that package: it also brings profiles for php-fpm, dnsmasq,
# Samba and others, which could change how other sites on this server run.
#
# To undo: sudo apparmor_parser -R /etc/apparmor.d/bwrap-userns-restrict
#          sudo rm /etc/apparmor.d/bwrap-userns-restrict
#          sudo apt-get remove bubblewrap
set -euo pipefail

if [ "$(uname -s)" != "Linux" ] || ! command -v apt-get > /dev/null; then
  echo "This script is for Ubuntu and Debian servers." >&2
  exit 1
fi
if [ "$(id -u)" -ne 0 ]; then
  echo "Run it with sudo: sudo bash scripts/setup-isolation.sh" >&2
  exit 1
fi

# Asked as an ordinary user: root is allowed what the service is not.
works() {
  runuser -u nobody -- /usr/bin/bwrap --ro-bind / / --unshare-user --unshare-pid --unshare-net true 2> /dev/null
}

# Another site's repository that cannot be refreshed (a changed label, an
# expired key) makes `apt-get update` fail. Only Ubuntu's own is needed here,
# and what follows stops by itself if the package cannot be had.
refresh() {
  apt-get update -qq || echo "Some package lists were not refreshed (see above); going on with the rest."
}

export DEBIAN_FRONTEND=noninteractive
if [ ! -x /usr/bin/bwrap ]; then
  echo "Installing bubblewrap ..."
  refresh
  apt-get install -y -qq bubblewrap > /dev/null
fi

PROFILE=/etc/apparmor.d/bwrap-userns-restrict
if ! works; then
  if [ "$(sysctl -n kernel.apparmor_restrict_unprivileged_userns 2> /dev/null || echo 0)" != "1" ]; then
    echo "bubblewrap is installed but does not start, and AppArmor is not the reason:" >&2
    runuser -u nobody -- /usr/bin/bwrap --ro-bind / / --unshare-user --unshare-pid --unshare-net true || true
    exit 1
  fi
  if [ ! -f "$PROFILE" ]; then
    echo "Fetching Ubuntu's AppArmor profile for bubblewrap ..."
    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    refresh
    # `apt-get download` checks the package's signature like an install does.
    (cd "$work" && apt-get download -qq apparmor-profiles 2> /dev/null && dpkg-deb -x apparmor-profiles_*.deb x)
    install -o root -g root -m 644 \
      "$work/x/usr/share/apparmor/extra-profiles/bwrap-userns-restrict" "$PROFILE"
  fi
  # Files in /etc/apparmor.d are loaded again at every start of the server.
  apparmor_parser -r "$PROFILE"
fi

if works; then
  echo "Done: isolation works ($(/usr/bin/bwrap --version)). The service uses it within a minute."
else
  echo "bubblewrap still does not start. Documents are checked without isolation, as before." >&2
  exit 1
fi
