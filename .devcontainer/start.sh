#!/bin/bash

echo "=== Installing backend dependencies ==="
cd /workspaces/polaris/backend
pip install -r requirements.txt -q --prefer-binary

echo "=== Starting backend ==="
nohup uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 > /tmp/backend.log 2>&1 &
echo "Backend started (PID $!)"

echo "=== Installing frontend dependencies ==="
cd /workspaces/polaris/frontend
npm install --silent

echo "=== Starting frontend ==="
nohup npm run dev -- --host 0.0.0.0 > /tmp/frontend.log 2>&1 &
echo "Frontend started (PID $!)"

echo "=== POLARIS running: frontend :3000, backend :8000 ==="
