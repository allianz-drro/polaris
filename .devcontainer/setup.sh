#!/bin/bash
set -e
echo "=== Installing backend dependencies ==="
cd /workspaces/polaris/backend
pip install -r requirements.txt --prefer-binary -q

echo "=== Installing frontend dependencies ==="
cd /workspaces/polaris/frontend
npm install --silent
echo "=== Setup complete ==="
