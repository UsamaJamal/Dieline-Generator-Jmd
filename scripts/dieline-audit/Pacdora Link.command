#!/bin/zsh
set -e
cd "${0:A:h}"
read -r "link?Paste Pacdora dieline URL: "
node link.mjs "$link"
