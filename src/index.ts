export { RUNTIME_MANIFEST } from "./manifest.js";
export { entityId, parseEntityId } from "./core/ids.js";
export { makeEvent, isDuplicate } from "./core/events.js";
export { parseOperatingMode, canWriteBack, isObserveOnly } from "./core/modes.js";
export {
  normalizeConfidence,
  isHighConfidenceUnsupported,
  mayAutonomousHighConsequence
} from "./core/confidence.js";
export { applyHumanOverride, liveWithoutOverride } from "./core/human-authority.js";
export {
  createActorRegistry,
  exampleActorRegistry,
  grantAuthority
} from "./core/actor-registry.js";
export { parseShadowMode, describeShadowMode } from "./core/shadow-modes.js";
export {
  applyEngagement,
  engagementNotice,
  isEngagementViolation
} from "./core/engagement-rules.js";
export { createOneBranchShadowConfig, requestShadowModeChange } from "./core/shadow-branch.js";
export {
  assertSealedRecommendationUnchanged,
  requireSettlementFields,
  settleRequired
} from "./core/settlement-harness.js";
export { appendRecord, emptyChain } from "./core/chains.js";
export { wrapEvidence } from "./inherited/evidence-packet.js";
export { comparePaths, refuseFabricatedEvidence } from "./inherited/trades-coherence.js";
export { evaluateDecisionGate } from "./inherited/decision-gate.js";
export { appendReceipt, createLedger, verifyLedger } from "./inherited/receipt-ledger.js";
export { sealCounterfactual, settleShadow } from "./inherited/shadow-engine.js";
export { openMorningPlan, rebaseFromActual } from "./inherited/trajectory-engine.js";
export { rankVans, assertGeographyNeverSoleWinner } from "./domain/call-fit.js";
export { applyCrossTradeWeight, assertSecondaryOnly, buildPrimaryPool, flagCrossTradeBehavior } from "./domain/cross-trade-matrix.js";
export { reconcileJob, asSkillScore, reconcileJobWithPartCosts, rollupPartCosts } from "./domain/job-economics.js";
export {
  collectDepartmentFlags,
  flagHandoffBehavior,
  flagNamedFailure,
  reconstructHandoff,
  systemBeforeBlame
} from "./domain/chain-d.js";
export { explainBookingBlock, recommendBlock, scoreRescheduleRisk } from "./domain/workforce-capacity.js";
export {
  aggregateCallClasses,
  callMatchesFilter,
  classifyCall,
  describeCallReason,
  parseCallDeskFilter
} from "./domain/call-class.js";
export { buildHuddleBoard, flagTraining, trainingFromJobEconomics, trainingNeeded } from "./domain/huddle-board.js";
export {
  buildPerformanceBoard,
  formatRankedBoard,
  knownJobMoney,
  performanceAsSkillScore,
  performanceAsTraining,
  syntheticPerformanceJobs
} from "./domain/performance-board.js";
export {
  defaultDriveMilesPath,
  inboundDriveMilesPath,
  loadDrivePerformance,
  readDriveMilesFile,
  summarizeDrive
} from "./domain/drive-miles.js";
export {
  defaultPositionsPath,
  inboundPositionsPath,
  loadLocalPositions,
  pinsFromMilesFile,
  readPositionFile,
  SYNTHETIC_POSITIONS
} from "./domain/local-positions.js";
export { buildMonitoring, callColumn } from "./desk/monitoring.js";
export {
  defaultTimeCardsPath,
  defaultTimeTrackingAuditPath,
  defaultTimeTrackingPath,
  inboundTimeCardsPath,
  loadTimeTracking,
  persistTimeTracking,
  readTimeCardsFile,
  recomputeTimeCard,
  SYNTHETIC_TIME_INPUTS
} from "./domain/time-tracking.js";
export {
  COVERAGE_LAYERS,
  coverageLayerLabel,
  defaultCoverageLayers,
  defaultCoverageLayersPath,
  defaultCoveragePath,
  inboundCoveragePath,
  loadCoverage,
  normalizeCoverageLayer,
  readCoverageFile,
  readCoverageLayers,
  SYNTHETIC_COVERAGE_FEATURES,
  writeCoverageLayer
} from "./domain/coverage-map.js";
export { buildRightTech, milesBetween, RIGHT_TECH_AUTHORITY, skillFit } from "./domain/right-tech.js";
export {
  buildInboundQualityReport,
  persistInboundQuality,
  readLocalPeerFragments,
  scoreInboundFragment,
  SYNTHETIC_INBOUND_FRAGMENTS
} from "./domain/inbound-quality.js";
export { optionCStartGate } from "./spine/option-c-start-gate.js";
export { fieldOfficeGate } from "./spine/field-office-gate.js";
export { FIELD_OFFICE_RELEASE, localBackendsConfigured } from "./spine/field-office-release.js";
export { azInterfaceSuiteCard } from "./spine/azinterface-suite-card.js";
export { localSoftwaresGate, plainSoftwaresLead } from "./spine/local-softwares-gate.js";
export {
  buildWorkTogether,
  nameCollaborations,
  SYNTHETIC_COLLABORATION_ASSIGNMENTS,
  syntheticDelayedHandoff,
  syntheticInstallFlag,
  workTogetherFromRevenue
} from "./domain/work-together.js";
export { buildFriction, frictionAsSkillScore, frictionAsTraining } from "./domain/friction.js";
export { buildWeeklyCallbackDigest } from "./desk/callback-week.js";
export { reconcilePipelines, paretoFrontier } from "./domain/decision-fabric.js";
export { requireReportMetadata } from "./domain/analytics.js";
export {
  archiveChannel,
  attachEvent,
  bindWarehouseDemand,
  createChannel,
  createManagedChannel,
  emitChannelEvent
} from "./domain/communications.js";
export {
  fireRecognition,
  flagRecognitionBehavior,
  mayRecognize,
  rewardRawRevenueAlone,
  turnoverAttribution
} from "./domain/recognition.js";
export {
  applyCompletion,
  forScope,
  explainMissionPace,
  lockMissionGoal,
  missionBoard,
  openMissionDay,
  retargetGoal
} from "./domain/mission-board.js";
export {
  adaptPartCost,
  applyManagerDecision,
  applyMarketAdaptation,
  applyShadowBaseline,
  collectEvidenceWhileLocked,
  recommendFromShadowBaseline,
  refuseLockedAutoRecalibrate
} from "./domain/pricebook.js";
export {
  applyLocationToEconomics,
  countOnVan,
  countWarehouse,
  defaultStockCountPath,
  economicsForLocation,
  emptyStockBook,
  fulfillmentQueueFromCounts,
  fulfillmentQueueFromDemand,
  persistStockCount,
  readStockBook,
  recommendVanProfile,
  recommendVanStock,
  recordStockCount
} from "./domain/truck-stock.js";
export { runFulfillmentTo, transitionFulfillment } from "./domain/fulfillment-machine.js";
export {
  appendImprovementFromCompletedJob,
  attachJobToAddress,
  jobPatternIsNotDefect
} from "./domain/property-jobs.js";
export {
  demandForecast,
  lunarPlumbingFeature,
  lunarWeightWithoutEarnedLift,
  synchronizedWindows
} from "./domain/weather-demand.js";
export {
  applyTagChange,
  mayHoldForIdealSeller,
  pickMaintenanceVan,
  sellingWeightForAge
} from "./domain/maintenance-routing.js";
export {
  advanceLifecycle,
  asPriorNotTruth,
  attachFact,
  createPropertyRecord,
  ingestSourceKind,
  marketDataIsAutomaticTruth,
  mayTreatAsVerifiedPropertyFact
} from "./domain/property-record.js";
export {
  estimatedEffectFromWork,
  recordImprovement,
  repairCostEqualsResaleUplift
} from "./domain/property-improvement-ledger.js";
export {
  dualValue,
  mortgageDemandPressure,
  projectTrajectory,
  propertyValueIsGuarantee,
  refuseMortgageHaircut,
  settleAgainstSale,
  valueRange
} from "./domain/property-value-engine.js";
export { neighborhoodMomentum, propertyConditionDelta } from "./domain/neighborhood-momentum.js";
export {
  asDiagnosticPrior,
  mayCallVerifiedSubjectDefect,
  neighborhoodPatternProvesSubjectDefect
} from "./domain/neighborhood-failure-patterns.js";
export { evidenceWeight, marketAdaptationWeight, moreSpecificOutweighsBroader, promotePattern } from "./domain/regional-recalibration.js";
export {
  hookCallFit,
  hookFieldAdvisor,
  hookTruckStock,
  hookWarehouse
} from "./domain/property-intelligence-hooks.js";
export * from "./rules/constitution.js";
export {
  admitHumanCorrection,
  admitInbound,
  admitInboundOrThrow,
  wrapperIsVerification
} from "./spine/fraggate-inbound.js";
export { DurableReceiptStore, openDurableReceipts } from "./spine/durable-receipts.js";
export { lockEvidence, runAction } from "./spine/run-action.js";
export {
  ingestServiceTitanCustomer,
  ingestServiceTitanEquipment,
  ingestServiceTitanJob,
  ingestServiceTitanPricebook,
  ingestServiceTitanShadow,
  mayWriteServiceTitan,
  refuseServiceTitanWrite,
  refuseServiceTitanWriteMethod
} from "./spine/servicetitan-shadow.js";
export {
  ingestProBooksBook,
  ingestProBooksCost,
  ingestProBooksItem,
  ingestProBooksShadow,
  ingestProBooksVendor,
  mayWriteProBooks,
  refuseProBooksWrite,
  refuseProBooksWriteMethod
} from "./spine/probooks-shadow.js";
export {
  inboundDir,
  inboundPath,
  refuseHostedTenantLayout
} from "./spine/inbound-layout.js";
export { defaultLocalInboundConfig, parseLocalInboundConfig } from "./spine/local-inbound-config.js";
export { isolateAlertsPath, isolateReceiptPath, openIsolatedReceipts, describeRuntimeIsolate } from "./spine/runtime-isolate.js";
export { healthLocal } from "./spine/health-local.js";
export { recordEngagementDrop } from "./spine/engagement-receipt.js";
export { runOptionCPrep, OPTION_C_PREP_BRANCH } from "./spine/option-c-prep.js";
export { runOptionCPilotStart, classifyOperatorInbound } from "./spine/option-c-pilot-start.js";
export { readIsolatePilot } from "./spine/pilot-isolate.js";
export { runRecordedShadowDays, runShadowDayDemo } from "./demo/shadow-day.js";
export { runByoAdmitDemo, printByoAdmitDemo } from "./demo/byo-admit.js";
export { runDropInDemo, printDropInDemo } from "./demo/drop-in.js";
export { runSealedShadowDemo, printSealedShadowDemo } from "./demo/shadow-sealed.js";
export { buildOperatorSnapshot } from "./desk/snapshot.js";
export { readShadowDesk, shadowDeskFromSnapshot, shadowReadsFromSnapshot } from "./desk/shadow-read.js";
export { startOperatorDesk } from "./desk/server.js";
export {
  acknowledgeAlert,
  applyDeskAlerts,
  assertLocalWebhook,
  alertDigestCsv,
  buildAlertDigest,
  defaultAlertConfig,
  dispatchLocalHooks,
  parseAlertConfig
} from "./desk/alerts.js";
export {
  FIELD_FLAG_KINDS,
  fieldFlagsFromInboundRow,
  parseFieldFlag,
  readFieldFlagDirectory,
  writeFieldFlagFile
} from "./desk/field-flags.js";
export { runOfficeShadow } from "./shadow/office-try.js";
export { runFieldShadow } from "./shadow/field-try.js";
export { buildAlertActionReport, persistAlertActions, proposeAlertActions, HUMAN_AUTHORITY_RULE } from "./desk/alert-actions.js";
export {
  ingestTradesAppShadow,
  mayWriteTradesApp,
  refuseTradesAppWrite
} from "./spine/trades-app-shadow.js";
export { admitDropInDocument, admitDropInFolder, detectDropIn } from "./spine/drop-in.js";

export {
  WRITE_PERMISSIONS,
  PERMISSION_MODES,
  PERMISSIONS_NOTE,
  defaultPermissionSettings,
  parsePermissionSettings,
  loadPermissionSettings,
  savePermissionSettings,
  enabledPermissions,
  isPermissionEnabled,
  skipsPrompt,
  defaultPermissionsPath,
  type PermissionSettings,
  type PermissionMode,
  type WritePermission
} from "./approvals/permissions.js";
export { ApprovalGate, ApprovalRefused, openApprovalGate, defaultApprovalLogPath, type ApprovalRequest, type WriteCallResult } from "./approvals/gate.js";
export { WRITE_TOOLS, findWriteTool, type WriteToolSpec } from "./approvals/tools.js";
export { runWriteBack, parseWriteBackends, defaultWriteBackendsPath, type WriteBackResult } from "./approvals/backends.js";
export { handleLocalMcp, localToolsList } from "./approvals/local-mcp.js";
export { analyzeInventory, availableQty, isUncounted } from "./domain/shop-inventory.js";
export { buildDispatchBoard, haversineMiles, haversineRoutingProvider, rankCall } from "./domain/gps-dispatch.js";
export { buildEtaBoard, buildEtaClock, formatCountdown } from "./domain/eta-clock.js";
export { buildRevenueBoard, REVENUE_HORIZONS } from "./domain/revenue-goals.js";
export { OPS_SAMPLE, SAMPLE_DEMO_BANNER } from "./domain/ops-sample.js";
export { appendLatticeNode, emptyDecisionLattice, verifyDecisionLattice } from "./domain/decision-lattice.js";
export { analyzeTopSold, buildGrowthBoard, calibrateChannels, evaluateExecuteGate, monitorCampaigns, simulateShadowCampaign, suggestSeasonalPromos } from "./domain/growth-engine.js";
export { adviseWithOllama, assertSafeOllamaBaseUrl, previewPublicOllama, readOllamaStatus } from "./domain/ollama-advisor.js";
export { aggregateZipMap, buildClientMap5d } from "./domain/client-map-5d.js";
export { allTetherCards, distributorCards, fieldTetherCards } from "./spine/platforms/tether-roster.js";
export { buildShopInventoryBoard } from "./modules/shop-inventory.js";
export { buildGpsDispatchBoard } from "./modules/gps-dispatch.js";
export { buildEtaClockBoard } from "./modules/eta-clock.js";
export { buildRevenueGoalsBoard } from "./modules/revenue-goals.js";
