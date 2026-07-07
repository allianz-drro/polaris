#!/bin/bash
set -e
echo "=== Installing ODBC ==="
curl -sSL https://packages.microsoft.com/keys/microsoft.asc | sudo apt-key add - 2>/dev/null
curl -sSL https://packages.microsoft.com/config/ubuntu/22.04/prod.list | sudo tee /etc/apt/sources.list.d/mssql-release.list > /dev/null
sudo apt-get update -qq
sudo ACCEPT_EULA=Y apt-get install -y msodbcsql18 unixodbc-dev
echo "=== Installing Python packages ==="
cd /workspaces/polaris/backend
pip install -r requirements.txt --prefer-binary -q
echo "=== Installing Node packages ==="
cd /workspaces/polaris/frontend
npm install --silent
echo "=== Setup complete ==="
