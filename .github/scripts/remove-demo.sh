#!/usr/bin/env bash
# Remove the demo of a line (its container and its files):   bash .github/scripts/remove-demo.sh <line> [--image]
set -uo pipefail
LINE="${1:-5.3.0}"
case "${LINE}" in 5.3.0|4.22.3) ;; *) echo "No line ${LINE}: the demo has 5.3.0 and 4.22.3." ; exit 1 ;; esac
ROOT="$(cd "$(dirname "$0")/../.." && pwd)" ; TAG="${LINE//./-}" ; NAME="express-steps-${TAG}"
docker rm -f "${NAME}" > /dev/null 2>&1
rm -rf "${ROOT}/demo-app/${TAG}"
[ "${2:-}" = --image ] && docker rmi 'docker.io/library/node@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f' > /dev/null 2>&1
echo "The demo of Express ${LINE} is removed."
