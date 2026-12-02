#!/usr/bin/env bash
set -euo pipefail

archive="$RUNNER_TEMP/maestro.zip"
curl --fail --location --silent --show-error --retry 3 --output "$archive" \
  https://github.com/mobile-dev-inc/Maestro/releases/download/cli-2.13.0/maestro.zip
printf '%s  %s\n' ccc536679ed35e3a84b7e9e5c364f2371204c291fb331fec8c00e3e496dda5ff "$archive" | shasum -a 256 -c -
unzip -q "$archive" -d "$RUNNER_TEMP/fitness-tools"
echo "$RUNNER_TEMP/fitness-tools/maestro/bin" >> "$GITHUB_PATH"
