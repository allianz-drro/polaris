# POLARIS — DR Resiliency Orchestration Dashboard

POLARIS is an internal Allianz Technology platform that tracks, orchestrates, and reports on the Disaster Recovery (DR) onboarding journey for all in-scope IT services across the Allianz Technology data centre portfolio. It provides a single pane of glass over the seven-phase DR lifecycle — from Enablement through CCP Integration — with AI-assisted gap analysis powered by Azure OpenAI.

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│  Browser  (React + Vite + TailwindCSS)                                 │
│  Azure Static Web App  ──  HTTPS  ──►  FastAPI backend                 │
└────────────────────────────────┬───────────────────────────────────────┘
                                 │
              ┌──────────────────▼──────────────────┐
              │  Azure App Service  (Linux B2)        │
              │  FastAPI  /  Python 3.11              │
              │  uvicorn  :8000                        │
              └───┬──────────────┬────────────────────┘
                  │              │
       ┌──────────▼──────┐  ┌───▼──────────────────────┐
       │  Azure SQL DB    │  │  Azure Blob Storage       │
       │  (S2 / 50 DTU)  │  │  container: polaris-docs  │
       └─────────────────┘  └──────────────────────────┘
                                         │
                              ┌──────────▼────────────┐
                              │  Azure OpenAI          │
                              │  GPT-4o  (analysis)    │
                              └───────────────────────┘
       Authentication: Azure AD (MSAL) — token passed in Authorization header
```

---

## Prerequisites

| Requirement | Version / Notes |
|---|---|
| Azure subscription | Contributor role on target resource group |
| Azure CLI | >= 2.55 (`az --version`) |
| Python | 3.11 |
| Node.js | 20 LTS |
| ODBC Driver | Microsoft ODBC Driver **18** for SQL Server |
| Git | Any recent version |

Install ODBC Driver 18 on Ubuntu/Debian:
```bash
curl https://packages.microsoft.com/keys/microsoft.asc | sudo apt-key add -
curl https://packages.microsoft.com/config/ubuntu/22.04/prod.list \
     | sudo tee /etc/apt/sources.list.d/mssql-release.list
sudo apt-get update
sudo ACCEPT_EULA=Y apt-get install -y msodbcsql18
```

On macOS:
```bash
brew tap microsoft/mssql-release https://github.com/Microsoft/homebrew-mssql-release
brew install msodbcsql18
```

---

## Local Development Setup

### 1 — Clone

```bash
git clone https://github.com/allianz-technology/polaris.git
cd polaris
```

### 2 — Backend

```bash
# Create and activate a virtual environment
python -m venv .venv
# Linux / macOS
source .venv/bin/activate
# Windows PowerShell
.\.venv\Scripts\Activate.ps1

# Install dependencies
pip install -r backend/requirements.txt

# Configure environment
cp backend/.env.example backend/.env
# Edit backend/.env — see Environment Variables table below
```

Start the development server:
```bash
uvicorn app.main:app --reload --app-dir backend
```

The API will be available at `http://localhost:8000`.  
Interactive docs: `http://localhost:8000/docs`

### 3 — Frontend

```bash
cd frontend
npm install

# Configure environment
cp .env.example .env
# Edit .env — set VITE_API_BASE_URL=http://localhost:8000

npm run dev
```

The React app will be available at `http://localhost:5173`.

### 4 — Database (local)

Either:
- Point `DATABASE_URL` at an Azure SQL database you already have, **or**
- Run SQL Server in Docker:

```bash
docker run -e "ACCEPT_EULA=Y" -e "SA_PASSWORD=YourStr0ngPa$$word!" \
  -p 1433:1433 --name polaris-sql -d mcr.microsoft.com/mssql/server:2022-latest
```

Then apply the schema and seed:
```bash
sqlcmd -S localhost -U sa -P 'YourStr0ngPa$$word!' \
       -i sql/schema.sql -i sql/seed.sql
```

---

## Azure Deployment

### One-time setup

```bash
# Log in and set the target subscription
az login
az account set --subscription "<subscription-id>"

# Create a resource group if it doesn't exist
az group create --name rg-polaris-prod --location westeurope
```

### Deploy all resources

```bash
az deployment group create \
  --resource-group rg-polaris-prod \
  --template-file infra/azure-deploy.bicep \
  --parameters \
      appName=polaris \
      location=westeurope \
      sqlAdminPassword="<YourStr0ngPassword!>" \
      azureOpenAIEndpoint="https://<your-aoai-resource>.openai.azure.com/" \
      azureOpenAIKey="<your-aoai-key>"
```

The command outputs `backendUrl`, `frontendUrl`, and `sqlServerFqdn` on completion.

### Deploy application code

**Backend** — zip deploy to App Service:
```bash
cd backend
zip -r ../deploy-backend.zip .
az webapp deploy \
  --resource-group rg-polaris-prod \
  --name polaris-api-<suffix> \
  --src-path ../deploy-backend.zip \
  --type zip
```

**Frontend** — the Static Web App is wired to GitHub Actions by default.  
Set the `AZURE_STATIC_WEB_APPS_API_TOKEN` secret in your GitHub repository settings.  
On every push to `main` the workflow in `.github/workflows/azure-static-web-apps.yml` will build and deploy the React app automatically.

### Apply database schema

```bash
sqlcmd -S <sqlServerFqdn> -U polarisadmin -P "<password>" \
       -d polaris-db \
       -i sql/schema.sql \
       -i sql/seed.sql
```

---

## Azure OpenAI Setup

1. In the Azure Portal, create an **Azure OpenAI** resource in a supported region (e.g. `swedencentral` or `eastus2`).
2. Inside the resource, go to **Model deployments** and deploy:
   - Model: `gpt-4o`
   - Deployment name: **`gpt-4o`** (the app reads `AZURE_OPENAI_DEPLOYMENT=gpt-4o`)
   - Version: `2024-08-06` or latest GA
3. Copy the **Endpoint** and one of the **Keys** into your `.env` / App Service settings.
4. Optionally enable **content filtering** policies as required by Allianz Technology security standards.

---

## Azure AD App Registration

### Create the registration

1. Azure Portal → **Azure Active Directory** → **App registrations** → **New registration**.
2. Name: `POLARIS`
3. Supported account types: **Accounts in this organizational directory only** (single tenant).

### Redirect URIs

| Platform | URI |
|---|---|
| Single-page application (SPA) | `http://localhost:5173` |
| Single-page application (SPA) | `https://<frontendUrl>` (from Bicep output) |
| Web (for Swagger UI / backend) | `http://localhost:8000/docs/oauth2-redirect` |
| Web | `https://<backendUrl>/docs/oauth2-redirect` |

### API permissions

| API | Permission | Type | Reason |
|---|---|---|---|
| Microsoft Graph | `User.Read` | Delegated | Read signed-in user's profile |
| Microsoft Graph | `openid` | Delegated | OIDC sign-in |
| Microsoft Graph | `profile` | Delegated | Access user display name / UPN |
| Microsoft Graph | `email` | Delegated | Access user e-mail |

Click **Grant admin consent** after adding the permissions.

### Expose an API (optional — for service-to-service calls)

- Application ID URI: `api://<client-id>`
- Scope name: `access_as_user`

---

## Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Required | Example | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | `Driver={ODBC Driver 18 for SQL Server};Server=tcp:...` | ODBC connection string for Azure SQL |
| `AZURE_STORAGE_CONNECTION_STRING` | Yes | `DefaultEndpointsProtocol=https;...` | Blob Storage connection string |
| `AZURE_STORAGE_CONTAINER` | Yes | `polaris-documents` | Blob container name |
| `AZURE_OPENAI_ENDPOINT` | Yes | `https://my-aoai.openai.azure.com/` | Azure OpenAI resource endpoint |
| `AZURE_OPENAI_KEY` | Yes | `abc123...` | Azure OpenAI API key |
| `AZURE_OPENAI_DEPLOYMENT` | Yes | `gpt-4o` | Model deployment name |
| `AZURE_AD_TENANT_ID` | Yes | `xxxxxxxx-...` | Azure AD tenant ID |
| `AZURE_AD_CLIENT_ID` | Yes | `yyyyyyyy-...` | App registration client ID |
| `ENVIRONMENT` | No | `development` | `development` or `production` |
| `LOG_LEVEL` | No | `INFO` | Python logging level |

### Frontend (`frontend/.env`)

| Variable | Required | Example | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | Yes | `http://localhost:8000` | Base URL of the FastAPI backend |
| `VITE_AD_CLIENT_ID` | Yes | `yyyyyyyy-...` | App registration client ID (same as backend) |
| `VITE_AD_TENANT_ID` | Yes | `xxxxxxxx-...` | Azure AD tenant ID |
| `VITE_AD_REDIRECT_URI` | Yes | `http://localhost:5173` | MSAL redirect URI for local dev |

---

## Project Structure

```
polaris/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI application entry point
│   │   ├── routers/           # API route modules (services, phases, docs, analysis)
│   │   ├── models/            # SQLAlchemy ORM models
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   ├── db/                # Database connection & session
│   │   └── services/          # Business logic (AI analysis, blob storage)
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   ├── pages/             # Page-level components (Dashboard, ServiceDetail)
│   │   ├── api/               # API client (axios)
│   │   └── auth/              # MSAL configuration
│   ├── package.json
│   └── .env.example
├── sql/
│   ├── schema.sql             # Azure SQL DDL
│   └── seed.sql               # Representative seed data
└── infra/
    └── azure-deploy.bicep     # Infrastructure as code
```

---

## License

Internal use only — Allianz Technology. Not for external distribution.
