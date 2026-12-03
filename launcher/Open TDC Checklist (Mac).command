#!/bin/bash
#  TDC Job Order Checklist — macOS launcher
#
#  Opens the checklist in a chrome-less app window: no tabs, no address
#  bar, its own Dock icon. It uses the Edge or Chrome already on the Mac,
#  so nothing is installed.
#
#  Keep this file in the same folder as tdc-job-order-checklist.html.
#
#  First run: macOS may block it because it came from the internet.
#  Right-click the file and choose Open, then confirm.

set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
PAGE="$DIR/tdc-job-order-checklist.html"

if [ ! -f "$PAGE" ]; then
  echo
  echo "  Could not find tdc-job-order-checklist.html next to this launcher."
  echo "  Keep both files together in the same folder, then try again."
  echo
  read -r -p "  Press Return to close. " _
  exit 1
fi

for APP in "/Applications/Microsoft Edge.app" "/Applications/Google Chrome.app"; do
  if [ -d "$APP" ]; then
    open -na "$APP" --args --app="file://$PAGE" --window-size=1440,950
    exit 0
  fi
done

# No Edge or Chrome — open it normally rather than failing.
open "$PAGE"
