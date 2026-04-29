#!/bin/bash
# Quick verification script for SynaptiVerse TypeScript backend

set -e

echo "🔍 SynaptiVerse TypeScript Verification"
echo "======================================="
echo ""

if ! command -v node &> /dev/null; then
  echo "❌ Node.js not found"
  exit 1
fi

echo "✅ Node: $(node --version)"

echo ""
echo "Checking TypeScript project files..."
REQUIRED_FILES=(
  "backend/package.json"
  "backend/tsconfig.json"
  "backend/api-bridge.ts"
  "backend/src/agents/web-ui.ts"
  "backend/src/agents/appointment-coordinator.ts"
  "backend/src/agents/medical-advisor.ts"
  "backend/src/metta/metta-interface.ts"
  "backend/tests/e2e-scenarios.test.ts"
  "check_deployment.ts"
)

for file in "${REQUIRED_FILES[@]}"; do
  if [ -f "$file" ]; then
    echo "✅ $file"
  else
    echo "❌ Missing: $file"
    exit 1
  fi
done

echo ""
echo "TypeScript migration files are in place."
