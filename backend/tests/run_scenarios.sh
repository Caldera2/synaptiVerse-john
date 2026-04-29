#!/bin/bash
# Run TypeScript E2E test scenarios for SynaptiVerse

set -e

echo "🚀 SynaptiVerse TS E2E Test Runner"
echo "==================================="
echo ""

if ! command -v node &> /dev/null; then
  echo "❌ Node.js is not installed"
  exit 1
fi

echo "✅ Node.js found"

echo ""
echo "Installing dependencies (if needed)..."
npm install --no-audit --no-fund

echo ""
echo "Running E2E test scenarios..."
npm test
