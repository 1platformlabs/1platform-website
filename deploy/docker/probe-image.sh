#!/usr/bin/env bash
# Arranca una imagen en un contenedor temporal, sin puerto publicado, y comprueba desde
# dentro lo que puede fallar en el kernel 3.10 del dedicado. No toca ningún otro contenedor.
# Uso: probe-image.sh <imagen> <env-file> [red existente]
# Corre con el bash 4.2 de CentOS 7: sin arreglos vacíos bajo `set -u` ni sintaxis nueva.
set -euo pipefail

IMAGE="${1:?falta la imagen}"
ENV_FILE="${2:?falta el env-file}"
NETWORK="${3:-}"
NAME="1platform-website-probe-$$"
HOST_HDR="${PROBE_HOST:-1platform.pro}"
MAX_SECONDS="${PROBE_SECONDS:-180}"
FLOOR="$(sed -n 's/^ARG NODE_RUNTIME_MIN=//p' "$(dirname "$0")/../../Dockerfile")"
LOG="$(mktemp)"
FOLLOW_PID=""

cleanup() {
    docker rm -f "$NAME" >/dev/null 2>&1 || true
    if [ -n "$FOLLOW_PID" ]; then kill "$FOLLOW_PID" 2>/dev/null || true; fi
    rm -f "$LOG"
}
trap cleanup EXIT

# El registro del temporal, con cada valor del env-file tapado.
show_log() {
    text="$(tail -n 40 "$LOG")"
    while IFS='=' read -r _ value || [ -n "$value" ]; do
        if [ "${#value}" -ge 8 ]; then text="${text//"$value"/***}"; fi
    done < "$ENV_FILE"
    printf '%s\n' "$text"
}

fail() {
    echo "::error::la imagen nueva no pasó la prueba: $1 (el contenedor vivo no se tocó)"
    show_log
    exit 1
}

inside() { timeout 30 docker exec "$NAME" "$@"; }

# Código HTTP de una ruta, pedido desde dentro al nginx del propio contenedor.
status_of() {
    inside node -e '
const [path, host] = process.argv.slice(1);
const req = require("http").get({ host: "127.0.0.1", port: 80, path, headers: { host } }, (res) => {
  console.log(res.statusCode);
  process.exit(0);
});
req.setTimeout(10000, () => process.exit(1));
req.on("error", () => process.exit(1));
' "$1" "$HOST_HDR" 2>/dev/null | grep -x '[0-9]\{3\}' || echo 000
}

[ -n "$FLOOR" ] || { echo "::error::no pude leer NODE_RUNTIME_MIN del Dockerfile"; exit 1; }
if [ -n "$NETWORK" ] && ! docker network inspect "$NETWORK" >/dev/null 2>&1; then
    NETWORK=""  # primer deploy: la red por defecto; nunca se crea una nueva
fi

# `timeout` dentro del contenedor: aunque se corte la sesión ssh, se apaga solo y `--rm` lo borra.
docker run -d --rm --name "$NAME" --memory=512m --env-file "$ENV_FILE" ${NETWORK:+--network "$NETWORK"} \
    --entrypoint timeout "$IMAGE" "$MAX_SECONDS" /entrypoint.sh >"$LOG" 2>&1 || fail "el contenedor no arranca"
docker logs -f "$NAME" >"$LOG" 2>&1 &
FOLLOW_PID=$!

code=000
i=0
while [ "$i" -lt 30 ]; do
    docker inspect "$NAME" >/dev/null 2>&1 || fail "el contenedor murió al arrancar"
    code="$(status_of /)"
    [ "$code" = "200" ] && break
    i=$((i + 1))
    sleep 2
done
[ "$code" = "200" ] || fail "/ respondió $code"
code="$(status_of /__ruta-que-no-existe__/)"
[ "$code" = "404" ] || fail "una ruta inexistente respondió $code"

inside node -e '
const [floor] = process.argv.slice(1);
const want = floor.split(".").map(Number);
const have = process.versions.node.split(".").map(Number);
if ((have.map((x, i) => x - want[i]).find((x) => x !== 0) || 0) < 0) process.exit(1);
console.log("node " + process.version + " (piso v" + floor + ")");
' "$FLOOR" || fail "node está por debajo del piso $FLOOR"
inside nginx -t >/dev/null 2>&1 || fail "nginx -t"
inside node -e '
require("/app/node_modules/sharp")({ create: { width: 16, height: 16, channels: 3, background: "red" } })
  .resize(8, 8)
  .png()
  .toBuffer()
  .then((png) => process.exit(png.length > 0 ? 0 : 1), () => process.exit(1));
' || fail "sharp no procesa una imagen"

echo "imagen nueva probada: / 200, ruta inexistente 404, nginx -t, sharp"
