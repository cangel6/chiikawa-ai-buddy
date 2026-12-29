#!/bin/sh
set -eu

# The desktop app may be launched without Homebrew on PATH.
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
exec node --disable-warning=ExperimentalWarning "$PLUGIN_ROOT/hooks/record.mjs"
