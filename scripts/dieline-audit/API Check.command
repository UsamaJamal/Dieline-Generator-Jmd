#!/bin/zsh
set -e
cd "${0:A:h}"
read "PACDORA_APP_ID?Dieline App ID: "
read -s "PACDORA_APP_KEY?Dieline App Key (hidden): "
echo
export PACDORA_APP_ID PACDORA_APP_KEY
node api.mjs
