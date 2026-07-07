#!/bin/bash
echo "=== Starting POLARIS ==="
cd /workspaces/polaris/backend
nohup python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 > /tmp/backend.log 2>&1 &
cd /workspaces/polaris/frontend
nohup npm run dev -- --host 0.0.0.0 --port 3000 > /tmp/frontend.log 2>&1 &
echo "=== Done — check PORTS tab in ~10 seconds ==="
