#!/bin/bash
echo "=== Starting POLARIS ==="
cd /workspaces/polaris/backend
cd /workspaces/polaris/backend && nohup uvicorn app.main:app --host 0.0.0.0 --port 8000 > /tmp/backend.log 2>&1 &
cd /workspaces/polaris/frontend
nohup npm run dev -- --host 0.0.0.0 > /tmp/frontend.log 2>&1 &
echo "=== POLARIS started: frontend :3000, backend :8000 ==="
