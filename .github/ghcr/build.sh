#!/usr/bin/env bash
set -euo pipefail
test "$(git rev-parse HEAD)" = "$GITHUB_SHA"
build_root=$(mktemp -d)
git archive "$GITHUB_SHA" | tar -xf - -C "$build_root"
cd "$build_root"
for service in app basemap; do
    context=.
    if [ "$service" = basemap ]; then context=services/plan-ign-raster; fi
    # Exporter le contexte réellement visible de COPY avec les mêmes exclusions.
    effective=$(mktemp -d)
    printf 'FROM scratch\nCOPY . /\n' | docker buildx build --file - --output "type=local,dest=$effective" "$context"
    python3 - "$effective" <<'PY'
from pathlib import Path
import sys
for p in Path(sys.argv[1]).rglob("*"):
    if (p.name in {".git", ".gemapi-demo", "audits", "node_modules", "__pycache__", "build", "dist"}
            or p.name.startswith(".env") or p.suffix in {".pem", ".key", ".log", ".pyc"}
            or p.name.endswith(".egg-info")):
        sys.exit(f"Chemin inattendu dans le contexte : {p.name}")
PY
    image="gemapi-$service:sha-$GITHUB_SHA"
    docker build --provenance=false --platform linux/amd64 --tag "$image" \
      --label "org.opencontainers.image.title=gemapi-$service" \
      --label org.opencontainers.image.source=https://github.com/jln-codes/gemapi-app \
      --label "org.opencontainers.image.revision=$GITHUB_SHA" \
      --build-arg "GEMAPI_BUILD_REVISION=$GITHUB_SHA" "$context"
    docker run --rm --entrypoint sh "$image" -ec \
      'for dir in /app /srv/plan-ign-raster; do
          test ! -d "$dir" || test -z "$(find "$dir" \( -name node_modules -prune \) -o \( -name ".env*" -o -name ".git" -o -name ".gemapi-demo" -o -name audits \) -print)"
       done'
done
docker run --rm "gemapi-app:sha-$GITHUB_SHA" python -m pip check
docker run --rm "gemapi-app:sha-$GITHUB_SHA" python -c \
  'from osgeo import gdal; import gemapi, gemapi_webapp.app; assert gdal.VersionInfo()'
