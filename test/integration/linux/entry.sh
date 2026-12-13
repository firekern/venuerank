#!/bin/bash
# Inside the container: the same run as on a Mac, on the .xpi the host built.
set -euo pipefail
XPI=1 bash /venuerank/test/integration/run.sh
