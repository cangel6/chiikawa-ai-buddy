cask "chiikawa-buddy" do
  version "0.1.0"
  sha256 "53a7887adcaac48067a0753370d0a5ef22a2fff85505bc2c25914f877060fac9"

  url "https://github.com/cangel6/chiikawa-ai-buddy/releases/download/v#{version}/chiikawa-buddy-#{version}-arm64-mac.zip"
  name "chiikawa-buddy"
  desc "Desktop companion for Codex and Claude Code"
  homepage "https://github.com/cangel6/chiikawa-ai-buddy"

  depends_on arch: :arm64

  app "chiikawa-buddy.app"

  uninstall quit: "com.buddycard.desktop"
end
