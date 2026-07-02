// =============================================================================
// POLARIS DR Resiliency Orchestration Dashboard
// Azure Bicep Deployment Template
// =============================================================================
// Deploy with:
//   az deployment group create \
//     --resource-group <rg-name> \
//     --template-file infra/azure-deploy.bicep \
//     --parameters appName=polaris location=westeurope \
//                  sqlAdminPassword=<secret> \
//                  azureOpenAIEndpoint=<endpoint> \
//                  azureOpenAIKey=<key>
// =============================================================================

@description('Azure region for all resources.')
param location string = resourceGroup().location

@description('Base name used as prefix for all resources.')
param appName string = 'polaris'

@description('SQL Server administrator password.')
@secure()
param sqlAdminPassword string

@description('Azure OpenAI service endpoint URL.')
param azureOpenAIEndpoint string = ''

@description('Azure OpenAI API key.')
@secure()
param azureOpenAIKey string = ''

// ---------------------------------------------------------------------------
// Variables
// ---------------------------------------------------------------------------
var uniqueSuffix       = uniqueString(resourceGroup().id)
var backendAppName     = '${appName}-api-${uniqueSuffix}'
var sqlServerName      = '${appName}-sql-${uniqueSuffix}'
var sqlDatabaseName    = '${appName}-db'
var sqlAdminLogin      = '${appName}admin'
var storageAccountName = toLower('${appName}stor${uniqueSuffix}')
var blobContainerName  = 'polaris-documents'
var appServicePlanName = '${appName}-plan'
var staticWebAppName   = '${appName}-frontend'

// ---------------------------------------------------------------------------
// 1. App Service Plan  (Linux B2)
// ---------------------------------------------------------------------------
resource appServicePlan 'Microsoft.Web/serverfarms@2023-01-01' = {
  name:     appServicePlanName
  location: location
  kind:     'linux'
  sku: {
    name:     'B2'
    tier:     'Basic'
    size:     'B2'
    capacity: 1
  }
  properties: {
    reserved: true   // required for Linux
  }
}

// ---------------------------------------------------------------------------
// 2. Storage Account + blob container
// ---------------------------------------------------------------------------
resource storageAccount 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name:     storageAccountName
  location: location
  kind:     'StorageV2'
  sku: {
    name: 'Standard_LRS'
  }
  properties: {
    accessTier:             'Hot'
    allowBlobPublicAccess:  false
    minimumTlsVersion:      'TLS1_2'
    supportsHttpsTrafficOnly: true
  }
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-01-01' = {
  parent: storageAccount
  name:   'default'
}

resource blobContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-01-01' = {
  parent: blobService
  name:   blobContainerName
  properties: {
    publicAccess: 'None'
  }
}

// Storage connection string for app settings
var storageConnectionString = 'DefaultEndpointsProtocol=https;AccountName=${storageAccount.name};AccountKey=${storageAccount.listKeys().keys[0].value};EndpointSuffix=core.windows.net'

// ---------------------------------------------------------------------------
// 3. Azure SQL Server + Database
// ---------------------------------------------------------------------------
resource sqlServer 'Microsoft.Sql/servers@2023-05-01-preview' = {
  name:     sqlServerName
  location: location
  properties: {
    administratorLogin:         sqlAdminLogin
    administratorLoginPassword: sqlAdminPassword
    version:                    '12.0'
    minimalTlsVersion:          '1.2'
    publicNetworkAccess:        'Enabled'
  }
}

// Allow Azure services to reach the SQL server
resource sqlFirewallAzureServices 'Microsoft.Sql/servers/firewallRules@2023-05-01-preview' = {
  parent: sqlServer
  name:   'AllowAllWindowsAzureIps'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress:   '0.0.0.0'
  }
}

resource sqlDatabase 'Microsoft.Sql/servers/databases@2023-05-01-preview' = {
  parent:   sqlServer
  name:     sqlDatabaseName
  location: location
  sku: {
    name:     'S2'
    tier:     'Standard'
    capacity: 50
  }
  properties: {
    collation:    'SQL_Latin1_General_CP1_CI_AS'
    zoneRedundant: false
  }
}

// Build SQL connection string (ODBC Driver 18 format used by pyodbc)
var sqlConnectionString = 'Driver={ODBC Driver 18 for SQL Server};Server=tcp:${sqlServer.properties.fullyQualifiedDomainName},1433;Database=${sqlDatabaseName};Uid=${sqlAdminLogin};Pwd=${sqlAdminPassword};Encrypt=yes;TrustServerCertificate=no;Connection Timeout=30;'

// ---------------------------------------------------------------------------
// 4. FastAPI Backend App Service
// ---------------------------------------------------------------------------
resource backendApp 'Microsoft.Web/sites@2023-01-01' = {
  name:     backendAppName
  location: location
  kind:     'app,linux'
  properties: {
    serverFarmId: appServicePlan.id
    siteConfig: {
      linuxFxVersion:    'PYTHON|3.11'
      appCommandLine:    'uvicorn app.main:app --host 0.0.0.0 --port 8000'
      alwaysOn:          true
      ftpsState:         'Disabled'
      minTlsVersion:     '1.2'
      http20Enabled:     true
      appSettings: [
        {
          name:  'DATABASE_URL'
          value: sqlConnectionString
        }
        {
          name:  'AZURE_STORAGE_CONNECTION_STRING'
          value: storageConnectionString
        }
        {
          name:  'AZURE_STORAGE_CONTAINER'
          value: blobContainerName
        }
        {
          name:  'AZURE_OPENAI_ENDPOINT'
          value: azureOpenAIEndpoint
        }
        {
          name:  'AZURE_OPENAI_KEY'
          value: azureOpenAIKey
        }
        {
          name:  'AZURE_OPENAI_DEPLOYMENT'
          value: 'gpt-4o'
        }
        {
          name:  'WEBSITE_RUN_FROM_PACKAGE'
          value: '1'
        }
        {
          name:  'SCM_DO_BUILD_DURING_DEPLOYMENT'
          value: 'true'
        }
        {
          name:  'ENVIRONMENT'
          value: 'production'
        }
      ]
    }
    httpsOnly: true
  }
}

// CORS — allow the Static Web App to call the backend
resource backendCors 'Microsoft.Web/sites/config@2023-01-01' = {
  parent: backendApp
  name:   'web'
  properties: {
    cors: {
      allowedOrigins: [
        'https://${staticWebApp.properties.defaultHostname}'
        'http://localhost:5173'
      ]
      supportCredentials: false
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Azure Static Web App (React frontend)
// ---------------------------------------------------------------------------
resource staticWebApp 'Microsoft.Web/staticSites@2023-01-01' = {
  name:     staticWebAppName
  location: location   // Static Web Apps have limited region availability;
  sku: {               // use 'centralus' or 'westeurope' in practice
    name: 'Free'
    tier: 'Free'
  }
  properties: {
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates:   true
    buildProperties: {
      appLocation:    '/'
      outputLocation: 'dist'
      appBuildCommand: 'npm run build'
    }
  }
}

// Static Web App app settings (pass backend URL at deployment time)
resource staticWebAppSettings 'Microsoft.Web/staticSites/config@2023-01-01' = {
  parent: staticWebApp
  name:   'appsettings'
  properties: {
    VITE_API_BASE_URL: 'https://${backendApp.properties.defaultHostName}'
  }
}

// ---------------------------------------------------------------------------
// Outputs
// ---------------------------------------------------------------------------
@description('HTTPS URL of the FastAPI backend.')
output backendUrl string = 'https://${backendApp.properties.defaultHostName}'

@description('HTTPS URL of the React frontend.')
output frontendUrl string = 'https://${staticWebApp.properties.defaultHostname}'

@description('Fully qualified domain name of the Azure SQL Server.')
output sqlServerFqdn string = sqlServer.properties.fullyQualifiedDomainName
