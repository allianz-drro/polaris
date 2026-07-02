-- =============================================================================
-- POLARIS DR Resiliency Orchestration Dashboard
-- Seed Data
-- =============================================================================
-- Run AFTER schema.sql.  Safe to re-run: uses MERGE so existing rows are
-- updated rather than duplicated.
-- =============================================================================

SET NOCOUNT ON;
GO

-- ---------------------------------------------------------------------------
-- services  (20 representative entries)
-- ---------------------------------------------------------------------------
MERGE [dbo].[services] AS target
USING (VALUES
    -- id will be assigned by IDENTITY; we match on bsn
    -- ( bsn, name, area, drci, status, orch, drro, aiops, prio, cv, owner, mgr, sme, trans, comment )

    -- 1 – HC Linux Application Server
    ( N'IF-BSN-0001', N'HC Linux Application Server',
      N'CDC HCE', N'DRCI.48H', N'Onboarded', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 1', 0,
      N'John Mueller', N'Sandra Richter', N'Thomas Bauer', N'Anna Schmidt',
      N'Fully onboarded. All phases complete.' ),

    -- 2 – HC Windows Application Server
    ( N'IF-BSN-0002', N'HC Windows Application Server',
      N'CDC HCE', N'DRCI.48H', N'Onboarded', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 1', 0,
      N'John Mueller', N'Sandra Richter', N'Klaus Fischer', N'Anna Schmidt',
      N'Fully onboarded. Failover tested Q1 2026.' ),

    -- 3 – Core Banking DB
    ( N'IF-BSN-0003', N'Core Banking DB',
      N'CDC Foundation', N'DRCI.04H', N'In Scope (pipeline)', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 1', 0,
      N'Maria Hoffmann', N'Frank Weber', N'Peter Schulz', N'Lisa Wagner',
      N'Phase 2 Automation in progress. Target completion Q3 2026.' ),

    -- 4 – Payment Gateway
    ( N'IF-BSN-0004', N'Payment Gateway',
      N'CDC ABS', N'DRCI.04H', N'Onboarded', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 1', 0,
      N'Stefan Becker', N'Frank Weber', N'Nicole Braun', N'Lisa Wagner',
      N'PCI-DSS compliant DR runbook validated.' ),

    -- 5 – Identity Provider (IDP)
    ( N'IF-BSN-0005', N'Identity Provider (IDP)',
      N'IT-Security Platform', N'DRCI.00H', N'DR Ready', N'Out of Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 1', 0,
      N'Andreas Krause', N'Heike Zimmermann', N'Michael Lange', N'Julia Koch',
      N'Active-Active deployment across two regions. Out of orchestration scope.' ),

    -- 6 – API Gateway
    ( N'IF-BSN-0006', N'API Gateway',
      N'CDC Foundation', N'DRCI.12H', N'In Scope', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 2', 0,
      N'Maria Hoffmann', N'Frank Weber', N'Tobias Neumann', N'Lisa Wagner',
      N'Kong-based gateway. DR runbook drafted.' ),

    -- 7 – Allianz Customer Portal
    ( N'IF-BSN-0007', N'Allianz Customer Portal',
      N'CDC HCP', N'DRCI.24H', N'', N'Scope TBD',
      N'SRM', N'',
      N'Priority 2', 0,
      N'Claudia Meyer', N'Sandra Richter', N'Markus Wolf', N'Anna Schmidt',
      N'DR scope assessment pending. Workshop scheduled Q3 2026.' ),

    -- 8 – Data Warehouse ETL
    ( N'IF-BSN-0008', N'Data Warehouse ETL',
      N'CDC ABS', N'DRCI.HWP', N'Partially Onboarded', N'In Scope',
      N'CV', N'',
      N'Priority 2', 1,
      N'Stefan Becker', N'Frank Weber', N'Sabine Hartmann', N'Lisa Wagner',
      N'Cold-vault strategy. Tape restore tested annually.' ),

    -- 9 – Archive Document Store
    ( N'IF-BSN-0009', N'Archive Document Store',
      N'CDC Foundation', N'DRCI.10D', N'', N'Scope TBD',
      N'CV', N'',
      N'Priority 3', 1,
      N'Maria Hoffmann', N'Frank Weber', N'Rainer Schmitt', N'Lisa Wagner',
      N'Long-term archival. Cold-vault assessment pending.' ),

    -- 10 – HR System
    ( N'IF-BSN-0010', N'HR System',
      N'AGN', N'DRCI.48H', N'In Scope', N'In Scope',
      N'SRM', N'',
      N'Priority 2', 0,
      N'Petra Klein', N'Dieter Vogel', N'Ingrid Sommer', N'Werner Brandt',
      N'SAP SuccessFactors. DR failover path documented.' ),

    -- 11 – Network Management Platform
    ( N'IF-BSN-0011', N'Network Management Platform',
      N'CDC Foundation', N'DRCI.12H', N'Partially Onboarded', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 2', 0,
      N'Andreas Krause', N'Heike Zimmermann', N'Lars Fuchs', N'Julia Koch',
      N'Phase 3 Solutioning complete. Testing planned Q4 2026.' ),

    -- 12 – Claims Processing Service
    ( N'IF-BSN-0012', N'Claims Processing Service',
      N'CDC HCP', N'DRCI.24H', N'Onboarded', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 1', 0,
      N'Claudia Meyer', N'Sandra Richter', N'Bernd Schreiber', N'Anna Schmidt',
      N'CCP integration complete. Monthly DR drills active.' ),

    -- 13 – Monitoring & Alerting Stack
    ( N'IF-BSN-0013', N'Monitoring & Alerting Stack',
      N'IT-Security Platform', N'DRCI.12H', N'In Scope', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 2', 0,
      N'Andreas Krause', N'Heike Zimmermann', N'Katharina Braun', N'Julia Koch',
      N'Prometheus/Grafana cluster. DR switchover automated.' ),

    -- 14 – Policy Administration System
    ( N'IF-BSN-0014', N'Policy Administration System',
      N'CDC PCS', N'DRCI.24H', N'Partially Onboarded', N'In Scope',
      N'SRM', N'',
      N'Priority 1', 0,
      N'Robert Engel', N'Monika Schubert', N'Dirk Hansen', N'Ute Böhm',
      N'Guidewire PolicyCenter. Phase 4 Testing in progress.' ),

    -- 15 – Customer Data Platform
    ( N'IF-BSN-0015', N'Customer Data Platform',
      N'CDC HCP', N'DRCI.48H', N'', N'Scope TBD',
      N'SRM', N'',
      N'Priority 3', 0,
      N'Claudia Meyer', N'Sandra Richter', N'Simone Günther', N'Anna Schmidt',
      N'CDP scope review required. Low priority until P1/P2 services complete.' ),

    -- 16 – Backup & Recovery Orchestrator
    ( N'IF-BSN-0016', N'Backup & Recovery Orchestrator',
      N'CDC Foundation', N'DRCI.04H', N'Onboarded', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 1', 0,
      N'Maria Hoffmann', N'Frank Weber', N'Carsten Vogt', N'Lisa Wagner',
      N'Veeam-based. Coordinates backup jobs for 200+ services.' ),

    -- 17 – Fraud Detection Engine
    ( N'IF-BSN-0017', N'Fraud Detection Engine',
      N'CDC ABS', N'DRCI.12H', N'In Scope', N'In Scope',
      N'SRM', N'AIOps Enabled',
      N'Priority 2', 0,
      N'Stefan Becker', N'Frank Weber', N'Anja Richter', N'Lisa Wagner',
      N'ML-based scoring engine. DR smoke tests automated.' ),

    -- 18 – Certificate & Key Management
    ( N'IF-BSN-0018', N'Certificate & Key Management',
      N'IT-Security Platform', N'DRCI.00H', N'DR Ready', N'Out of Scope',
      N'SRM', N'',
      N'Priority 1', 0,
      N'Andreas Krause', N'Heike Zimmermann', N'Oliver Ziegler', N'Julia Koch',
      N'HashiCorp Vault. HSM-backed. Geo-redundant by design.' ),

    -- 19 – Actuarial Calculation Platform
    ( N'IF-BSN-0019', N'Actuarial Calculation Platform',
      N'CDC HCE', N'DRCI.72H', N'Partially Onboarded', N'In Scope',
      N'SRM', N'',
      N'Priority 3', 0,
      N'John Mueller', N'Sandra Richter', N'Florian Bauer', N'Anna Schmidt',
      N'Batch-heavy workload. DR RTO 72h accepted by business.' ),

    -- 20 – Regulatory Reporting Service
    ( N'IF-BSN-0020', N'Regulatory Reporting Service',
      N'AGN', N'DRCI.NDR', N'', N'Out of Scope',
      N'SRM', N'',
      N'Priority 4', 0,
      N'Petra Klein', N'Dieter Vogel', N'Gerd Maier', N'Werner Brandt',
      N'NDR classification confirmed by CISO office. No DR required.' )

) AS source (
    bsn, name, area, drci, status, orch,
    drro, aiops, prio, cv,
    owner, mgr, sme, trans, comment
)
ON target.[bsn] = source.[bsn]

WHEN MATCHED THEN
    UPDATE SET
        [name]       = source.[name],
        [area]       = source.[area],
        [drci]       = source.[drci],
        [status]     = source.[status],
        [orch]       = source.[orch],
        [drro]       = source.[drro],
        [aiops]      = source.[aiops],
        [prio]       = source.[prio],
        [cv]         = source.[cv],
        [owner]      = source.[owner],
        [mgr]        = source.[mgr],
        [sme]        = source.[sme],
        [trans]      = source.[trans],
        [comment]    = source.[comment],
        [updated_at] = GETUTCDATE()

WHEN NOT MATCHED BY TARGET THEN
    INSERT (bsn, name, area, drci, status, orch, drro, aiops, prio, cv, owner, mgr, sme, trans, comment)
    VALUES (source.bsn, source.name, source.area, source.drci, source.status, source.orch,
            source.drro, source.aiops, source.prio, source.cv,
            source.owner, source.mgr, source.sme, source.trans, source.comment);
GO

-- ---------------------------------------------------------------------------
-- phase_states for service_id = 1  (HC Linux Application Server — all complete)
-- ---------------------------------------------------------------------------
MERGE [dbo].[phase_states] AS target
USING (VALUES
    ( 1, 0, N'Enablement',       1, 0 ),
    ( 1, 1, N'Analysis',         1, 0 ),
    ( 1, 2, N'Automation',       1, 0 ),
    ( 1, 3, N'Solutioning',      1, 0 ),
    ( 1, 4, N'Testing',          1, 0 ),
    ( 1, 5, N'Implementation',   1, 0 ),
    ( 1, 6, N'CCP Integration',  1, 0 )
) AS source (service_id, phase_index, phase_name, is_complete, is_active)
ON  target.[service_id]  = source.[service_id]
AND target.[phase_index] = source.[phase_index]

WHEN MATCHED THEN
    UPDATE SET
        [phase_name]  = source.[phase_name],
        [is_complete] = source.[is_complete],
        [is_active]   = source.[is_active],
        [updated_at]  = GETUTCDATE()

WHEN NOT MATCHED BY TARGET THEN
    INSERT (service_id, phase_index, phase_name, is_complete, is_active)
    VALUES (source.service_id, source.phase_index, source.phase_name,
            source.is_complete, source.is_active);
GO

-- ---------------------------------------------------------------------------
-- phase_states for service_id = 3  (Core Banking DB — Phase 2 active)
-- ---------------------------------------------------------------------------
MERGE [dbo].[phase_states] AS target
USING (VALUES
    ( 3, 0, N'Enablement',       1, 0 ),
    ( 3, 1, N'Analysis',         1, 0 ),
    ( 3, 2, N'Automation',       0, 1 ),   -- in progress
    ( 3, 3, N'Solutioning',      0, 0 ),
    ( 3, 4, N'Testing',          0, 0 ),
    ( 3, 5, N'Implementation',   0, 0 ),
    ( 3, 6, N'CCP Integration',  0, 0 )
) AS source (service_id, phase_index, phase_name, is_complete, is_active)
ON  target.[service_id]  = source.[service_id]
AND target.[phase_index] = source.[phase_index]

WHEN MATCHED THEN
    UPDATE SET
        [phase_name]  = source.[phase_name],
        [is_complete] = source.[is_complete],
        [is_active]   = source.[is_active],
        [updated_at]  = GETUTCDATE()

WHEN NOT MATCHED BY TARGET THEN
    INSERT (service_id, phase_index, phase_name, is_complete, is_active)
    VALUES (source.service_id, source.phase_index, source.phase_name,
            source.is_complete, source.is_active);
GO

PRINT 'Seed complete. 20 services loaded; phase_states seeded for service_id 1 and 3.';
GO
