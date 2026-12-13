#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")"
rm -f venuerank.xpi
cd src
zip -qr ../venuerank.xpi . -x ".*"
cd ..
echo "Built venuerank.xpi"
