#!/bin/bash
curl -sSL https://packages.microsoft.com/keys/microsoft.asc | sudo apt-key add - 2>/dev/null || true
curl -sSL https://packages.microsoft.com/config/ubuntu/22.04/prod.list | sudo tee /etc/apt/sources.list.d/mssql-release.list > /dev/null || true
sudo apt-get update -qq || true
sudo ACCEPT_EULA=Y apt-get install -y msodbcsql18 unixodbc-dev || true
pip install -r /workspaces/polaris/backend/requirements.txt --prefer-binary -q || true
cd /workspaces/polaris/frontend && npm install --silent || true
echo "Setup done"
