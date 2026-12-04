#!/usr/bin/env bash
# The demo of this pack's own suite, from nothing: the pack's own demo app (demo/), its packages at the line's exact
# versions (demo/packages.json) installed in Node 24's official image by its digest, the session secret made here
# into a file only you can read (never in the code), and the app run with node as the container's main process
# under an init, in production mode.
#   bash .github/scripts/build-demo.sh <line>     (5.3.0 or 4.22.3)
set -uo pipefail
LINE="${1:-5.3.0}"
case "${LINE}" in
  5.3.0) PORT=8720 ;;
  4.22.3) PORT=8721 ;;
  *) echo "No line ${LINE}: the demo has 5.3.0 and 4.22.3." ; exit 1 ;;
esac
IMAGE='docker.io/library/node@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f'
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TAG="${LINE//./-}" ; NAME="express-steps-${TAG}" ; DIR="${ROOT}/demo-app/${TAG}"
docker rm -f "${NAME}" > /dev/null 2>&1
rm -rf "${DIR}" ; mkdir -p "${DIR}" ; chmod 700 "${DIR}"
cp -a "${ROOT}/demo/." "${DIR}/"
node -e "
const pins = require(process.argv[1])[process.argv[2]];
require('fs').writeFileSync(process.argv[3], JSON.stringify({ name: 'webship-express-demo', private: true, license: 'MIT', dependencies: pins }, null, 2) + '\n');
" "${ROOT}/demo/packages.json" "${LINE}" "${DIR}/package.json" || exit 1
( umask 077 ; node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))" > "${DIR}/session-secret" )
docker pull -q "${IMAGE}" > /dev/null || exit 1
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -e npm_config_cache=/tmp/.npm -e npm_config_update_notifier=false -v "${DIR}:/app" -w /app "${IMAGE}" \
  npm install --omit=dev --no-audit --no-fund --loglevel=error > /dev/null || { echo "The packages of Express ${LINE} could not be installed." ; exit 1 ; }
docker run -d --name "${NAME}" --init --memory 256m --user "$(id -u):$(id -g)" -p "127.0.0.1:${PORT}:3000" \
  -e NODE_ENV=production -e SESSION_SECRET_FILE=/app/session-secret -v "${DIR}:/app:ro" -w /app "${IMAGE}" node app.js > /dev/null || exit 1
for i in $(seq 1 60) ; do
  if curl -fs "http://127.0.0.1:${PORT}/" > /dev/null ; then
    echo "The demo of Express ${LINE} is up at http://127.0.0.1:${PORT} ($(docker logs "${NAME}" 2>&1 | grep -m1 "listens on"))." ; exit 0
  fi
  sleep 1
done
echo "The demo of Express ${LINE} did not answer." ; docker logs --tail 40 "${NAME}" ; exit 1
