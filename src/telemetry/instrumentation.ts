// Frontend instrumentation simplified - telemetry is now handled directly
// via Application Insights SDK in src/services/telemetry.ts
// Connection string is loaded from config.json under "stkTelemetry"

export function initializeTelemetry() {
  // No-op: Telemetry is initialized in src/services/telemetry.ts
  // This file is kept for compatibility but does nothing
  console.log('✅ Telemetry initialization deferred to service layer');
}
