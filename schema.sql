-- =============================================================================
-- POLARIS DR Resiliency Orchestration Dashboard
-- Azure SQL Schema
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. services
-- ---------------------------------------------------------------------------
IF NOT EXISTS (
    SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[services]') AND type = 'U'
)
BEGIN
    CREATE TABLE [dbo].[services] (
        [id]         INT            IDENTITY(1,1)  NOT NULL,
        [bsn]        NVARCHAR(50)                  NOT NULL,
        [name]       NVARCHAR(200)                 NOT NULL,
        [area]       NVARCHAR(100)                 NULL,
        [drci]       NVARCHAR(20)                  NULL,
        [status]     NVARCHAR(50)                  NULL  DEFAULT '',
        [orch]       NVARCHAR(50)                  NULL  DEFAULT 'Scope TBD',
        [drro]       NVARCHAR(100)                 NULL,
        [aiops]      NVARCHAR(100)                 NULL,
        [prio]       NVARCHAR(20)                  NULL,
        [cv]         BIT                           NOT NULL  DEFAULT 0,
        [owner]      NVARCHAR(200)                 NULL,
        [mgr]        NVARCHAR(200)                 NULL,
        [sme]        NVARCHAR(200)                 NULL,
        [trans]      NVARCHAR(200)                 NULL,
        [comment]    NVARCHAR(MAX)                 NULL,
        [created_at] DATETIME2                     NOT NULL  DEFAULT GETUTCDATE(),
        [updated_at] DATETIME2                     NULL,

        CONSTRAINT [PK_services]      PRIMARY KEY CLUSTERED ([id] ASC),
        CONSTRAINT [UQ_services_bsn]  UNIQUE ([bsn])
    );
END;
GO

-- ---------------------------------------------------------------------------
-- 2. phase_states
-- ---------------------------------------------------------------------------
IF NOT EXISTS (
    SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[phase_states]') AND type = 'U'
)
BEGIN
    CREATE TABLE [dbo].[phase_states] (
        [id]          INT           IDENTITY(1,1)  NOT NULL,
        [service_id]  INT                          NOT NULL,
        [phase_index] INT                          NOT NULL,   -- 0-6
        [phase_name]  NVARCHAR(50)                 NULL,
        [is_complete] BIT                          NOT NULL  DEFAULT 0,
        [is_active]   BIT                          NOT NULL  DEFAULT 0,
        [updated_at]  DATETIME2                    NOT NULL  DEFAULT GETUTCDATE(),

        CONSTRAINT [PK_phase_states]                  PRIMARY KEY CLUSTERED ([id] ASC),
        CONSTRAINT [UQ_phase_states_svc_phase]        UNIQUE ([service_id], [phase_index]),
        CONSTRAINT [FK_phase_states_service_id]       FOREIGN KEY ([service_id])
            REFERENCES [dbo].[services] ([id]) ON DELETE CASCADE,
        CONSTRAINT [CK_phase_states_phase_index]      CHECK ([phase_index] BETWEEN 0 AND 6)
    );
END;
GO

-- ---------------------------------------------------------------------------
-- 3. phase_documents
-- ---------------------------------------------------------------------------
IF NOT EXISTS (
    SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[phase_documents]') AND type = 'U'
)
BEGIN
    CREATE TABLE [dbo].[phase_documents] (
        [id]           INT            IDENTITY(1,1)  NOT NULL,
        [service_id]   INT                           NOT NULL,
        [phase_index]  INT                           NOT NULL,
        [filename]     NVARCHAR(255)                 NULL,
        [blob_url]     NVARCHAR(1000)                NULL,
        [content_type] NVARCHAR(100)                 NULL,
        [uploaded_at]  DATETIME2                     NOT NULL  DEFAULT GETUTCDATE(),
        [uploaded_by]  NVARCHAR(200)                 NULL,

        CONSTRAINT [PK_phase_documents]             PRIMARY KEY CLUSTERED ([id] ASC),
        CONSTRAINT [FK_phase_documents_service_id]  FOREIGN KEY ([service_id])
            REFERENCES [dbo].[services] ([id]) ON DELETE CASCADE
    );
END;
GO

-- ---------------------------------------------------------------------------
-- 4. analysis_results
-- ---------------------------------------------------------------------------
IF NOT EXISTS (
    SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[analysis_results]') AND type = 'U'
)
BEGIN
    CREATE TABLE [dbo].[analysis_results] (
        [id]            INT            IDENTITY(1,1)  NOT NULL,
        [service_id]    INT                           NOT NULL,
        [phase_index]   INT                           NOT NULL,
        [document_id]   INT                           NULL,
        [analysis_type] NVARCHAR(50)                  NOT NULL  DEFAULT 'knowledge_base',
        [gaps]          NVARCHAR(MAX)                 NULL,   -- JSON array
        [created_at]    DATETIME2                     NOT NULL  DEFAULT GETUTCDATE(),
        [created_by]    NVARCHAR(200)                 NULL,

        CONSTRAINT [PK_analysis_results]              PRIMARY KEY CLUSTERED ([id] ASC),
        CONSTRAINT [FK_analysis_results_service_id]   FOREIGN KEY ([service_id])
            REFERENCES [dbo].[services] ([id]) ON DELETE CASCADE,
        CONSTRAINT [FK_analysis_results_document_id]  FOREIGN KEY ([document_id])
            REFERENCES [dbo].[phase_documents] ([id])
    );
END;
GO

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- services
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_services_area' AND object_id = OBJECT_ID('dbo.services'))
    CREATE NONCLUSTERED INDEX [IX_services_area]   ON [dbo].[services] ([area]);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_services_drci' AND object_id = OBJECT_ID('dbo.services'))
    CREATE NONCLUSTERED INDEX [IX_services_drci]   ON [dbo].[services] ([drci]);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_services_prio' AND object_id = OBJECT_ID('dbo.services'))
    CREATE NONCLUSTERED INDEX [IX_services_prio]   ON [dbo].[services] ([prio]);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_services_status' AND object_id = OBJECT_ID('dbo.services'))
    CREATE NONCLUSTERED INDEX [IX_services_status] ON [dbo].[services] ([status]);
GO

-- phase_states
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_phase_states_service_id' AND object_id = OBJECT_ID('dbo.phase_states'))
    CREATE NONCLUSTERED INDEX [IX_phase_states_service_id] ON [dbo].[phase_states] ([service_id]);
GO

-- analysis_results
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_analysis_results_svc_phase' AND object_id = OBJECT_ID('dbo.analysis_results'))
    CREATE NONCLUSTERED INDEX [IX_analysis_results_svc_phase]
        ON [dbo].[analysis_results] ([service_id], [phase_index]);
GO
