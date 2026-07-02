#!/bin/bash
cd /workspaces/polaris/backend
nohup uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 > /tmp/backend.log 2>&1 &
cd /workspaces/polaris/frontend
nohup npm run dev -- --host 0.0.0.0 > /tmp/frontend.log 2>&1 &
echo "POLARIS started — frontend :3000, backend :8000"
