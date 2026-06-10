#!/usr/bin/env bash
set -euo pipefail

PROJECT_NAME="kasibuy"
SITE_DIR="web"

echo "📍 Current folder:"
pwd

echo "🔎 Checking required files..."
test -f "$SITE_DIR/index.html"
test -f "$SITE_DIR/telegram.html"
test -f "$SITE_DIR/assets/kasibuy.css"
test -f "$SITE_DIR/assets/kasibuy.js"
test -f "$SITE_DIR/assets/kasibuy-telegram.js"
test -f "$SITE_DIR/assets/brand/mark.svg"
test -f "$SITE_DIR/assets/brand/favicon.svg"
test -f "$SITE_DIR/assets/brand/app-icon.svg"
test -f "$SITE_DIR/assets/brand/verified.svg"
test -f "$SITE_DIR/assets/brand/campaign-stamp.svg"
test -f "$SITE_DIR/assets/brand/og-share.svg"

echo "✅ Required files found."

echo "🚀 Deploying to Cloudflare Pages..."
npx wrangler pages deploy "$SITE_DIR" \
  --project-name "$PROJECT_NAME" \
  --commit-dirty=true

echo "✅ Deployment command completed."

echo "🌍 Test these:"
echo "https://kasibuy.pages.dev"
echo "https://kasibuy.pages.dev/telegram.html"
echo "https://kasibuy.pages.dev/assets/brand/mark.svg"
