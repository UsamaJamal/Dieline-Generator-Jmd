#!/bin/zsh
set -e
cd "${0:A:h}"
[[ -d node_modules ]] || npm ci
node audit.mjs --login --resume
open results/188260/index.html
