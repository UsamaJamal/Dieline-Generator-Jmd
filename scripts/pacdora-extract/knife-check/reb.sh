# Bundles our generators for the check tools. Run from anywhere.
D=$(cd "$(dirname "$0")" && pwd); cd "$D/../../.." && node_modules/.bin/esbuild "$D/ours.ts" --bundle --format=esm --platform=node --alias:@=./resources/js --outfile="$D/ours.mjs" --log-level=error '--define:import.meta.env={}'
