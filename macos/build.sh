#!/bin/sh
set -eu

project=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
bundle="$project/dist/Buddy Card.app"
contents="$bundle/Contents"
module_cache=$(mktemp -d "${TMPDIR:-/tmp}/buddy-swift-cache.XXXXXX")
trap 'rm -rf "$module_cache"' EXIT

mkdir -p "$contents/MacOS" "$contents/Resources"
swiftc -O -parse-as-library -target "$(uname -m)-apple-macos13.0" \
    -module-cache-path "$module_cache" "$project"/macos/*.swift -o "$contents/MacOS/BuddyCard"
cp "$project/macos/Info.plist" "$contents/"
sips -s format icns -z 512 512 "$project/desktop/chiikawa-icon.png" \
    --out "$contents/Resources/Chiikawa.icns" >/dev/null
for name in assets lib web; do
    rsync -r --exclude=.DS_Store "$project/plugins/chiikawa-buddy/$name/" "$contents/Resources/$name/"
done
codesign --force --sign - "$bundle"
printf '%s\n' "$bundle"
