# Telemetry Implementation Plan for Storm the Keep

**Document Version:** 1.0  
**Date:** February 2026  
**Author:** Research Team  

---

## Executive Summary

This document evaluates telemetry options for Storm the Keep, a gamified developer onboarding application built with React/TypeScript frontend and Express.js backend. The evaluation focuses on Azure-native solutions, OpenTelemetry (OTEL) integration, and tracking mechanisms for quest completion, CLI usage, and user feedback.

**Recommendation:** Implement **Azure Application Insights** with **OpenTelemetry SDK** for comprehensive telemetry coverage, supplemented by custom event tracking for quest completion and user feedback.

**Key Design Decision:** Every telemetry event automatically includes **repository context** (repository name, URL, environment) to enable filtering and comparison across different installations of Storm the Keep. Since Storm the Keep runs as a git submodule within parent repositories, this context is essential for multi-tenant analytics and cross-repository performance comparison.

---

## Table of Contents

1. [Current Application Architecture](#current-application-architecture)
2. [Telemetry Requirements](#telemetry-requirements)
3. [Azure-Based Telemetry Options](#azure-based-telemetry-options)
4. [OpenTelemetry (OTEL) Evaluation](#opentelemetry-otel-evaluation)
5. [Recommended Solution](#recommended-solution)
6. [Implementation Design](#implementation-design)
7. [Quest Completion Tracking](#quest-completion-tracking)
8. [CLI Usage Tracking](#cli-usage-tracking)
9. [In-App Feedback System](#in-app-feedback-system)
10. [Privacy & Compliance](#privacy--compliance)
11. [Implementation Roadmap](#implementation-roadmap)
12. [Cost Estimation](#cost-estimation)

---

## Current Application Architecture

### Stack Overview
- **Frontend:** React 18, TypeScript, Zustand (state management), Vite
- **Backend:** Express.js, node-pty, WebSocket (ws)
- **Key Features:**
  - Gamified quest system with 5 AI agents
  - In-browser CLI with xterm.js for agent interaction
  - Quest verification system (file, command, git, manual)
  - Progress persistence via server-side storage
  - GitHub Copilot CLI integration via WebSocket/PTY

### Data Flow Points
1. **Quest Events:** Quest start, objective completion, quest completion, XP rewards
2. **CLI Events:** Command execution, agent switching, session management
3. **User Interactions:** Agent messaging, feedback submission, navigation
4. **Application Events:** Login/session start, agent unlock, configuration loading
5. **Errors:** Frontend errors, backend errors, WebSocket disconnections

---

## Telemetry Requirements

### Functional Requirements

#### 1. Application Usage Metrics
- **User Sessions:** Track active users, session duration, return users
- **Page Views:** Navigation patterns, screen time per view
- **Performance:** Page load times, API response times, client-side errors
- **Availability:** Uptime monitoring, error rates, dependency health

#### 2. Quest Completion Tracking
- **Quest Lifecycle:**
  - Quest started (timestamp, quest ID, agent ID)
  - Quest completed (duration, attempts, XP earned)
  - Quest abandoned (time spent before abandonment)
- **Objective Tracking:**
  - Individual objective completion status
  - Verification method used (manual, file, command, git, etc.)
  - Time per objective
- **Progress Analytics:**
  - Completion rates per quest
  - Average time to complete per quest/agent
  - Drop-off points (where users abandon)
  - Most/least completed quests

#### 3. CLI Usage Tracking
- **Command Execution:**
  - Command types (Copilot CLI commands, shell commands)
  - Frequency of use per agent
  - Command success/failure rates
- **Agent Interaction:**
  - Active agent switches
  - Messages sent per agent
  - Session duration per agent
- **Terminal Events:**
  - Terminal sessions initiated
  - WebSocket connection health
  - PTY process lifecycle events

#### 4. User Feedback Tracking
- **In-App Feedback:**
  - Thumbs up/down events (context: quest, agent, feature)
  - Feedback submission location
  - Optional text feedback
- **Sentiment Analysis:**
  - Positive vs. negative feedback trends
  - Feedback correlation with quest difficulty
  - Agent-specific satisfaction scores

#### 5. Retention Metrics
- **User Retention:**
  - Day 1, Day 7, Day 30 retention rates
  - Cohort analysis
  - Re-engagement patterns
- **Quest Progression:**
  - Average quests completed per user
  - Time to first quest completion
  - Time to agent unlock

#### 6. Repository Context (Multi-Tenant Analytics)
- **Repository Identification:**
  - Track which parent repository Storm the Keep is running in
  - Include repository name, URL, and environment in every event
  - Enable filtering and segmentation by repository
- **Cross-Repository Analytics:**
  - Compare quest completion rates across repositories
  - Identify best-performing repositories for benchmarking
  - Segment user cohorts by repository
  - Generate per-repository dashboards and reports
- **Use Cases:**
  - "Show me quest completion rates for the Backend Team repository"
  - "Compare CLI usage between Repository A and Repository B"
  - "Which repositories have the highest user satisfaction scores?"
  - "Filter all dashboards to show only Production environment data"

### Non-Functional Requirements
- **Privacy:** No PII collection without consent, GDPR/CCPA compliance
- **Performance:** Minimal performance overhead (<5ms per event)
- **Reliability:** No telemetry failures should impact app functionality
- **Cost-Effective:** Predictable costs, scalable pricing
- **Azure Integration:** Native Azure support for Microsoft ecosystem

---

## Azure-Based Telemetry Options

### Option 1: Azure Application Insights

**Overview:**  
Application Insights is Azure's native Application Performance Management (APM) service, providing comprehensive monitoring for web applications.

#### Pros
✅ **Native Azure Integration:** Seamless integration with Azure services  
✅ **Automatic Instrumentation:** Auto-collects HTTP requests, dependencies, exceptions, performance counters  
✅ **Application Map:** Visual dependency mapping  
✅ **Live Metrics:** Real-time monitoring dashboard  
✅ **Smart Detection:** AI-powered anomaly detection  
✅ **Log Analytics:** Powerful KQL query language  
✅ **Custom Events:** Easy custom event tracking  
✅ **Client/Server Correlation:** Automatic request correlation across tiers  
✅ **OpenTelemetry Support:** Native OTEL integration  
✅ **Cost-Effective:** Free tier (1 GB/month), predictable pricing beyond  

#### Cons
❌ **Azure Lock-In:** Vendor-specific (though OTEL mitigates this)  
❌ **Learning Curve:** KQL queries require learning  
❌ **Limited Free Tier:** May need paid tier for production usage  

#### Best For
- Applications running on Azure or planning to migrate
- Teams already using Azure ecosystem
- Need for automatic instrumentation with minimal code changes

---

### Option 2: Prometheus + Grafana on Azure

**Overview:**  
Open-source monitoring solution with Prometheus (metrics collection) and Grafana (visualization), deployable on Azure Container Instances or Azure Kubernetes Service.

#### Pros
✅ **Open Source:** No vendor lock-in, community-driven  
✅ **Flexible:** Highly customizable dashboards  
✅ **Pull-Based:** Reliable scraping model  
✅ **Industry Standard:** Wide adoption, extensive ecosystem  
✅ **Azure Managed Prometheus:** Available as Azure Monitor managed service  
✅ **Multi-Cloud:** Portable across cloud providers  

#### Cons
❌ **Complex Setup:** Requires infrastructure management (even with managed service)  
❌ **Limited Distributed Tracing:** Requires additional tools (Jaeger, Tempo)  
❌ **No Automatic Instrumentation:** Requires manual instrumentation  
❌ **Storage Costs:** Additional storage costs for long-term retention  
❌ **Operational Overhead:** Self-management of Prometheus/Grafana  
❌ **Not Purpose-Built for Apps:** Designed for infrastructure metrics, not APM  

#### Best For
- Infrastructure-heavy applications
- Teams with Kubernetes/containerized workloads
- Need for on-premises compatibility

---

### Option 3: Azure Monitor + Log Analytics

**Overview:**  
Azure's unified monitoring platform combining metrics, logs, and alerts. Application Insights is built on top of this platform.

#### Pros
✅ **Unified Platform:** Single pane of glass for all Azure resources  
✅ **Flexible Queries:** KQL for complex analytics  
✅ **Integration:** Works with Application Insights, VM Insights, Container Insights  
✅ **Alerting:** Robust alerting system  
✅ **Workbooks:** Custom dashboards and reports  

#### Cons
❌ **Overlap with App Insights:** App Insights is often better for application-level monitoring  
❌ **Complexity:** Steeper learning curve for full platform  
❌ **Cost:** Can be expensive at scale  

#### Best For
- Organizations with heavy Azure infrastructure investment
- Need for unified monitoring across all Azure resources

---

### Option 4: Third-Party APM (DataDog, New Relic, Dynatrace)

**Overview:**  
Third-party APM solutions with Azure deployment support.

#### Pros
✅ **Feature-Rich:** Comprehensive APM features  
✅ **Multi-Cloud:** Not locked to Azure  
✅ **Mature Products:** Battle-tested in enterprise environments  
✅ **Support:** Dedicated vendor support  

#### Cons
❌ **Cost:** Typically more expensive than Azure-native solutions  
❌ **Not Azure-Native:** Requires external account/subscription  
❌ **Data Egress:** Potential Azure egress costs  
❌ **Out of Scope:** Per requirements, focus on Azure solutions  

---

## OpenTelemetry (OTEL) Evaluation

### What is OpenTelemetry?

OpenTelemetry (OTEL) is a vendor-neutral, open-source observability framework providing a unified set of APIs, SDKs, and tools for collecting telemetry data (traces, metrics, logs).

### OTEL Coverage for Storm the Keep

#### ✅ What OTEL Can Handle

1. **Automatic Instrumentation**
   - HTTP/HTTPS requests (frontend & backend)
   - Express.js middleware auto-instrumentation
   - React performance tracking (via web SDK)
   - WebSocket connections (via manual instrumentation)
   - Database queries (if added in future)

2. **Manual Instrumentation**
   - Custom spans for quest operations
   - Custom metrics for CLI commands
   - Event tracking for user actions
   - Distributed tracing across frontend/backend

3. **Data Export**
   - Direct export to Azure Application Insights via OTLP exporter
   - Prometheus export for metrics
   - Console export for debugging
   - Flexible exporter plugins

4. **Semantic Conventions**
   - Standardized attribute names
   - Consistent trace context propagation
   - HTTP, RPC, database semantic conventions

#### ❌ What OTEL Cannot Handle (Requires Custom Implementation)

1. **Business Logic Tracking**
   - Quest completion events (custom events needed)
   - Agent interaction specifics (manual instrumentation)
   - Feedback submission (custom event tracking)

2. **Application-Specific Metrics**
   - XP earned per user
   - Quest drop-off rates
   - Agent popularity metrics
   - Custom aggregations

3. **User Session Management**
   - User identification (requires custom context)
   - Session correlation across refreshes

### OTEL + Application Insights Integration

**Architecture:**
```
React App (OTEL Web SDK)
  ↓
OTLP/HTTP → Azure Application Insights
  ↑
Express Backend (OTEL Node SDK)
```

**Benefits:**
- ✅ Vendor flexibility: Switch from App Insights to another backend with minimal code changes
- ✅ Standard instrumentation: Follow industry best practices
- ✅ Future-proof: OTEL is becoming the industry standard
- ✅ Community support: Large ecosystem of plugins and exporters

**Recommendation:** **Use OTEL SDKs with Azure Application Insights as the backend**. This provides vendor flexibility while leveraging Azure's managed infrastructure.

---

## Recommended Solution

### Primary Recommendation: Azure Application Insights + OpenTelemetry SDK

**Architecture Overview:**

```
┌─────────────────────────────────────────────────────────────────┐
│                        Storm the Keep                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────────┐              ┌─────────────────┐           │
│  │  React Frontend │              │  Express Backend │          │
│  │                 │              │                   │          │
│  │  - OTEL Web SDK │◄────────────►│  - OTEL Node SDK │          │
│  │  - Custom Events│              │  - Auto-instrumen│          │
│  │  - Error Tracking│             │  - WebSocket     │          │
│  └────────┬────────┘              └────────┬─────────┘          │
│           │                                 │                    │
└───────────┼─────────────────────────────────┼────────────────────┘
            │                                 │
            │         OTLP/HTTP               │
            │                                 │
            ▼                                 ▼
    ┌───────────────────────────────────────────────┐
    │      Azure Application Insights                │
    │                                                 │
    │  - Traces (Distributed Tracing)                │
    │  - Metrics (Performance, Custom)               │
    │  - Logs (Errors, Events)                       │
    │  - Custom Events (Quests, CLI, Feedback)       │
    └───────────────┬───────────────────────────────┘
                    │
                    ▼
    ┌───────────────────────────────────────────────┐
    │         Azure Log Analytics                    │
    │                                                 │
    │  - KQL Queries                                 │
    │  - Custom Dashboards                           │
    │  - Alerts & Notifications                      │
    └─────────────────────────────────────────────────┘
```

### Why This Combination?

1. **Best of Both Worlds:**
   - OTEL provides vendor neutrality and standard instrumentation
   - App Insights provides managed infrastructure and powerful analytics

2. **Minimal Code Changes:**
   - OTEL auto-instrumentation handles 80% of telemetry needs
   - Custom events for business logic (quests, CLI, feedback)

3. **Azure Integration:**
   - Native Azure service, no external accounts
   - Seamless integration with Azure DevOps, Azure Monitor
   - Cost-effective pricing model

4. **Future-Proof:**
   - Can switch backends (e.g., to self-hosted) by changing OTEL exporter
   - OTEL is becoming the industry standard (CNCF project)

5. **Developer Experience:**
   - Simple SDK integration
   - Rich query language (KQL)
   - Built-in dashboards and visualizations

---

## Implementation Design

### Phase 1: Core Telemetry Infrastructure

#### 1.1 Dependencies Installation

**NPM Packages:**
```json
{
  "dependencies": {
    "@opentelemetry/api": "^1.7.0",
    "@opentelemetry/sdk-node": "^0.45.0",
    "@opentelemetry/auto-instrumentations-node": "^0.40.0",
    "@opentelemetry/exporter-trace-otlp-http": "^0.45.0",
    "@opentelemetry/sdk-trace-web": "^1.18.0",
    "@opentelemetry/instrumentation-xml-http-request": "^0.45.0",
    "@opentelemetry/instrumentation-fetch": "^0.45.0",
    "@opentelemetry/context-zone": "^1.18.0",
    "@azure/monitor-opentelemetry-exporter": "^1.0.0-beta.16",
    "applicationinsights": "^2.9.0"
  }
}
```

#### 1.2 Backend Instrumentation

**File:** `server/telemetry/instrumentation.ts`

```typescript
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { AzureMonitorTraceExporter } from '@azure/monitor-opentelemetry-exporter';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';

export function initializeTelemetry() {
  const connectionString = process.env.APPLICATIONINSIGHTS_CONNECTION_STRING;
  
  if (!connectionString) {
    console.warn('Application Insights not configured - telemetry disabled');
    return;
  }

  const traceExporter = new AzureMonitorTraceExporter({
    connectionString,
  });

  const sdk = new NodeSDK({
    resource: new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: 'storm-the-keep-backend',
      [SemanticResourceAttributes.SERVICE_VERSION]: '0.1.0',
    }),
    traceExporter,
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': {
          enabled: false, // Disable filesystem instrumentation (too noisy)
        },
      }),
    ],
  });

  sdk.start();
  
  console.log('✅ OpenTelemetry instrumentation started');

  // Graceful shutdown
  process.on('SIGTERM', () => {
    sdk.shutdown()
      .then(() => console.log('Telemetry terminated'))
      .catch((error) => console.error('Error terminating telemetry', error));
  });
}
```

**File:** `server/index.ts` (modify)

```typescript
import { initializeTelemetry } from './telemetry/instrumentation.js';

// Initialize telemetry BEFORE any other imports
initializeTelemetry();

import express from 'express';
// ... rest of imports
```

#### 1.3 Frontend Instrumentation

**File:** `src/telemetry/instrumentation.ts`

```typescript
import { WebTracerProvider } from '@opentelemetry/sdk-trace-web';
import { AzureMonitorTraceExporter } from '@azure/monitor-opentelemetry-exporter';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { XMLHttpRequestInstrumentation } from '@opentelemetry/instrumentation-xml-http-request';
import { FetchInstrumentation } from '@opentelemetry/instrumentation-fetch';
import { ZoneContextManager } from '@opentelemetry/context-zone';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';

export function initializeTelemetry() {
  const connectionString = import.meta.env.VITE_APPLICATIONINSIGHTS_CONNECTION_STRING;
  
  if (!connectionString) {
    console.warn('Application Insights not configured - telemetry disabled');
    return;
  }

  const provider = new WebTracerProvider({
    resource: new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: 'storm-the-keep-frontend',
      [SemanticResourceAttributes.SERVICE_VERSION]: '0.1.0',
    }),
  });

  const exporter = new AzureMonitorTraceExporter({
    connectionString,
  });

  provider.addSpanProcessor(new BatchSpanProcessor(exporter));
  provider.register({
    contextManager: new ZoneContextManager(),
  });

  registerInstrumentations({
    instrumentations: [
      new XMLHttpRequestInstrumentation({
        propagateTraceHeaderCorsUrls: [/.*/], // Allow trace propagation
      }),
      new FetchInstrumentation({
        propagateTraceHeaderCorsUrls: [/.*/],
      }),
    ],
  });

  console.log('✅ OpenTelemetry frontend instrumentation started');
}
```

**File:** `src/main.tsx` (modify)

```typescript
import { initializeTelemetry } from './telemetry/instrumentation';

// Initialize telemetry first
initializeTelemetry();

import React from 'react';
import ReactDOM from 'react-dom/client';
// ... rest of imports
```

#### 1.4 Custom Telemetry Service

**File:** `src/services/telemetry.ts`

```typescript
import { trace, context, SpanStatusCode } from '@opentelemetry/api';
import appInsights from 'applicationinsights';

const tracer = trace.getTracer('storm-the-keep');

export interface TelemetryEvent {
  name: string;
  properties?: Record<string, string | number | boolean>;
  measurements?: Record<string, number>;
}

interface RepositoryContext {
  repoName: string;
  repoUrl: string;
  environment: string; // 'development' | 'production' | repo name
}

class TelemetryService {
  private client?: appInsights.TelemetryClient;
  private repositoryContext?: RepositoryContext;

  constructor() {
    const connectionString = import.meta.env.VITE_APPLICATIONINSIGHTS_CONNECTION_STRING;
    if (connectionString) {
      appInsights.setup(connectionString)
        .setAutoCollectRequests(false) // Handled by OTEL
        .setAutoCollectPerformance(false)
        .setAutoCollectExceptions(true)
        .start();
      
      this.client = appInsights.defaultClient;
      this.loadRepositoryContext();
    }
  }

  /**
   * Load repository context from config to identify which parent repo 
   * Storm the Keep is running in (as a submodule)
   */
  private async loadRepositoryContext(): Promise<void> {
    try {
      const response = await fetch('/api/config');
      const config = await response.json();
      
      this.repositoryContext = {
        repoName: config.repo?.name || 'unknown',
        repoUrl: config.repo?.repoUrl || 'unknown',
        environment: config.repo?.name || 'development',
      };
    } catch (error) {
      console.warn('Failed to load repository context for telemetry:', error);
      this.repositoryContext = {
        repoName: 'unknown',
        repoUrl: 'unknown',
        environment: 'development',
      };
    }
  }

  /**
   * Get base properties that should be included in every telemetry event
   * This includes the repository context to filter events by parent repo
   */
  private getBaseProperties(): Record<string, string> {
    return {
      repoName: this.repositoryContext?.repoName || 'unknown',
      repoUrl: this.repositoryContext?.repoUrl || 'unknown',
      environment: this.repositoryContext?.environment || 'development',
    };
  }

  /**
   * Track a custom event with automatic repository context
   */
  trackEvent(event: TelemetryEvent): void {
    if (!this.client) return;

    this.client.trackEvent({
      name: event.name,
      properties: {
        ...this.getBaseProperties(),
        ...event.properties,
      },
      measurements: event.measurements,
    });
  }

  /**
   * Track a metric with automatic repository context
   */
  trackMetric(name: string, value: number, properties?: Record<string, string>): void {
    if (!this.client) return;

    this.client.trackMetric({
      name,
      value,
      properties: {
        ...this.getBaseProperties(),
        ...properties,
      },
    });
  }

  /**
   * Create a traced operation with automatic repository context
   */
  async traceOperation<T>(
    name: string,
    operation: () => Promise<T>,
    attributes?: Record<string, string | number | boolean>
  ): Promise<T> {
    const span = tracer.startSpan(name, {
      attributes: {
        ...this.getBaseProperties(),
        ...attributes,
      },
    });

    try {
      const result = await context.with(
        trace.setSpan(context.active(), span),
        operation
      );
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error instanceof Error ? error.message : 'Unknown error',
      });
      span.recordException(error as Error);
      throw error;
    } finally {
      span.end();
    }
  }
}

export const telemetry = new TelemetryService();
```

**Key Features:**
- **Automatic Repository Context:** Every telemetry event automatically includes `repoName`, `repoUrl`, and `environment` properties
- **Parent Repository Tracking:** When Storm the Keep runs as a submodule, the parent repository is identified from `config.json`
- **Filtering Capability:** Analytics queries can filter by repository to compare performance across different installations

#### 1.5 Repository Context Tracking

**Overview:**  
Storm the Keep runs as a git submodule within parent repositories. Each parent repository represents a different team, project, or codebase using the onboarding system. To enable analytics and comparison across installations, every telemetry event must include the parent repository context.

**Implementation Strategy:**

1. **Configuration Source:** The repository context is loaded from `config.json` which contains:
   ```json
   {
     "repo": {
       "name": "Example Repository",
       "repoUrl": "https://github.com/example/example-repo"
     }
   }
   ```

2. **Automatic Inclusion:** The `TelemetryService` automatically appends repository context to every event:
   - `repoName`: The name of the parent repository (e.g., "MyCompany Backend")
   - `repoUrl`: The URL of the parent repository
   - `environment`: The repository name or environment identifier

3. **Use Cases:**
   - **Cross-Repository Analytics:** Compare quest completion rates across different repositories
   - **Performance Comparison:** Identify which repositories have better onboarding experiences
   - **Filtering:** Filter dashboards to show metrics for specific repositories
   - **Segmentation:** Segment users by repository for targeted improvements

4. **Example Event with Repository Context:**
   ```typescript
   telemetry.trackEvent({
     name: 'QuestCompleted',
     properties: {
       // Automatically added by TelemetryService:
       // repoName: 'MyCompany Backend',
       // repoUrl: 'https://github.com/mycompany/backend',
       // environment: 'MyCompany Backend',
       
       // Event-specific properties:
       questId: 'quest-001',
       questTitle: 'Learn the Codebase',
       agentId: 'lorekeeper',
       userId: 'user-123',
     },
   });
   ```

5. **Backend Implementation:**

**File:** `server/services/telemetry.ts`

```typescript
import appInsights from 'applicationinsights';
import fs from 'fs/promises';
import { resolveConfigPath } from '../utils/configPath.js';

interface RepositoryContext {
  repoName: string;
  repoUrl: string;
  environment: string;
}

class BackendTelemetryService {
  private client?: appInsights.TelemetryClient;
  private repositoryContext?: RepositoryContext;

  async initialize() {
    const connectionString = process.env.APPLICATIONINSIGHTS_CONNECTION_STRING;
    if (!connectionString) {
      console.warn('Application Insights not configured');
      return;
    }

    appInsights.setup(connectionString)
      .setAutoCollectRequests(false)
      .setAutoCollectPerformance(false)
      .setAutoCollectExceptions(true)
      .start();
    
    this.client = appInsights.defaultClient;
    await this.loadRepositoryContext();
  }

  private async loadRepositoryContext(): Promise<void> {
    try {
      const configPath = await resolveConfigPath('config.json');
      const configData = await fs.readFile(configPath, 'utf-8');
      const config = JSON.parse(configData);
      
      this.repositoryContext = {
        repoName: config.repo?.name || 'unknown',
        repoUrl: config.repo?.repoUrl || 'unknown',
        environment: config.repo?.name || 'development',
      };
      
      console.log('✅ Telemetry repository context loaded:', this.repositoryContext.repoName);
    } catch (error) {
      console.warn('Failed to load repository context:', error);
      this.repositoryContext = {
        repoName: 'unknown',
        repoUrl: 'unknown',
        environment: 'development',
      };
    }
  }

  private getBaseProperties(): Record<string, string> {
    return {
      repoName: this.repositoryContext?.repoName || 'unknown',
      repoUrl: this.repositoryContext?.repoUrl || 'unknown',
      environment: this.repositoryContext?.environment || 'development',
    };
  }

  trackEvent(name: string, properties?: Record<string, string | number | boolean>): void {
    if (!this.client) return;

    this.client.trackEvent({
      name,
      properties: {
        ...this.getBaseProperties(),
        ...properties,
      },
    });
  }
}

export const backendTelemetry = new BackendTelemetryService();
```

**File:** `server/index.ts` (modify)

```typescript
import { backendTelemetry } from './services/telemetry.js';

// Initialize telemetry with repository context
await backendTelemetry.initialize();

// ... rest of server startup
```

**Benefits:**
- ✅ **Multi-Tenant Analytics:** Track metrics across all repositories using Storm the Keep
- ✅ **Comparative Analysis:** Identify best practices by comparing high-performing repositories
- ✅ **Segmented Reporting:** Generate reports specific to individual teams or projects
- ✅ **Scalability:** Support unlimited parent repositories without code changes

---

## Quest Completion Tracking

### Events to Track

#### 1. Quest Started
```typescript
telemetry.trackEvent({
  name: 'QuestStarted',
  properties: {
    questId: quest.id,
    questTitle: quest.title,
    agentId: quest.agent,
    userId: userId, // Anonymized user ID
    sessionId: sessionId,
  },
  measurements: {
    questOrder: quest.order,
    xpReward: quest.xpReward,
  },
});
```

#### 2. Objective Completed
```typescript
telemetry.trackEvent({
  name: 'ObjectiveCompleted',
  properties: {
    questId: quest.id,
    objectiveId: objective.id,
    verificationType: objective.verification.type,
    userId: userId,
  },
  measurements: {
    attemptNumber: attempts,
    timeSpentSeconds: duration,
  },
});
```

#### 3. Quest Completed
```typescript
telemetry.trackEvent({
  name: 'QuestCompleted',
  properties: {
    questId: quest.id,
    questTitle: quest.title,
    agentId: quest.agent,
    userId: userId,
  },
  measurements: {
    totalTimeSeconds: duration,
    totalAttempts: attempts,
    xpEarned: quest.xpReward,
    objectiveCount: quest.objectives.length,
  },
});
```

#### 4. Quest Abandoned
```typescript
telemetry.trackEvent({
  name: 'QuestAbandoned',
  properties: {
    questId: quest.id,
    agentId: quest.agent,
    userId: userId,
    lastObjectiveId: lastObjective.id,
  },
  measurements: {
    timeSpentSeconds: duration,
    objectivesCompleted: completedCount,
    objectivesTotal: totalCount,
    completionPercentage: (completedCount / totalCount) * 100,
  },
});
```

### Implementation in Quest Store

**File:** `src/stores/gameStore.ts` (modify)

```typescript
import { telemetry } from '../services/telemetry';

// In startQuest method
startQuest: (questId: string) => {
  const quest = get().quests.find(q => q.id === questId);
  if (!quest) return;

  // Track quest started
  telemetry.trackEvent({
    name: 'QuestStarted',
    properties: {
      questId: quest.id,
      questTitle: quest.title,
      agentId: quest.agent,
      userId: get().userId,
    },
    measurements: {
      xpReward: quest.xpReward,
    },
  });

  // ... existing logic
},

// In completeQuest method
completeQuest: (questId: string) => {
  const quest = get().quests.find(q => q.id === questId);
  if (!quest) return;

  const progress = get().questProgress[questId];
  const duration = Date.now() - new Date(progress.startedAt).getTime();

  // Track quest completed
  telemetry.trackEvent({
    name: 'QuestCompleted',
    properties: {
      questId: quest.id,
      questTitle: quest.title,
      agentId: quest.agent,
      userId: get().userId,
    },
    measurements: {
      totalTimeSeconds: Math.floor(duration / 1000),
      totalAttempts: progress.attempts,
      xpEarned: quest.xpReward,
    },
  });

  // ... existing logic
},
```

### Analytics Queries

**Quest Completion Rate:**
```kql
customEvents
| where name == "QuestStarted" or name == "QuestCompleted"
| summarize 
    Started = countif(name == "QuestStarted"),
    Completed = countif(name == "QuestCompleted")
    by tostring(customDimensions.questId)
| extend CompletionRate = (Completed * 100.0) / Started
| order by CompletionRate asc
```

**Quest Completion Rate by Repository:**
```kql
customEvents
| where name == "QuestStarted" or name == "QuestCompleted"
| summarize 
    Started = countif(name == "QuestStarted"),
    Completed = countif(name == "QuestCompleted")
    by tostring(customDimensions.questId), tostring(customDimensions.repoName)
| extend CompletionRate = (Completed * 100.0) / Started
| order by repoName, CompletionRate asc
```

**Average Quest Duration:**
```kql
customEvents
| where name == "QuestCompleted"
| extend DurationMinutes = todouble(customMeasurements.totalTimeSeconds) / 60
| summarize 
    AvgDuration = avg(DurationMinutes),
    MedianDuration = percentile(DurationMinutes, 50),
    P95Duration = percentile(DurationMinutes, 95)
    by tostring(customDimensions.questTitle)
| order by AvgDuration desc
```

**Quest Drop-Off Analysis:**
```kql
customEvents
| where name == "QuestAbandoned"
| extend CompletionPct = todouble(customMeasurements.completionPercentage)
| summarize 
    AbandonCount = count(),
    AvgCompletionBeforeAbandon = avg(CompletionPct)
    by tostring(customDimensions.questId)
| order by AbandonCount desc
```

**Repository Comparison - Quest Performance:**
```kql
customEvents
| where name == "QuestCompleted"
| extend DurationMinutes = todouble(customMeasurements.totalTimeSeconds) / 60
| summarize 
    TotalQuests = count(),
    AvgDuration = avg(DurationMinutes),
    AvgAttempts = avg(todouble(customMeasurements.totalAttempts))
    by tostring(customDimensions.repoName)
| order by TotalQuests desc
```

---

## CLI Usage Tracking

### Events to Track

#### 1. CLI Command Executed
```typescript
telemetry.trackEvent({
  name: 'CLICommandExecuted',
  properties: {
    commandType: 'copilot' | 'shell' | 'agent',
    activeAgent: currentAgent,
    userId: userId,
    sessionId: cliSessionId,
    commandCategory: getCommandCategory(command), // e.g., 'chat', 'explain', 'fix'
  },
  measurements: {
    executionTimeMs: duration,
  },
});
```

#### 2. Agent Switched
```typescript
telemetry.trackEvent({
  name: 'AgentSwitched',
  properties: {
    fromAgent: previousAgent,
    toAgent: newAgent,
    userId: userId,
    switchMethod: 'cli' | 'ui',
  },
  measurements: {
    sessionDurationMs: previousAgentSessionDuration,
  },
});
```

#### 3. CLI Session Started/Ended
```typescript
telemetry.trackEvent({
  name: 'CLISessionStarted',
  properties: {
    activeAgent: currentAgent,
    userId: userId,
  },
});

telemetry.trackEvent({
  name: 'CLISessionEnded',
  properties: {
    activeAgent: lastAgent,
    userId: userId,
  },
  measurements: {
    sessionDurationMs: duration,
    commandsExecuted: commandCount,
  },
});
```

#### 4. WebSocket Events
```typescript
telemetry.trackEvent({
  name: 'WebSocketConnectionChanged',
  properties: {
    status: 'connected' | 'disconnected' | 'error',
    userId: userId,
  },
});
```

### Implementation in CLI Store

**File:** `src/stores/cliStore.ts` (modify)

```typescript
import { telemetry } from '../services/telemetry';

// Track command execution
sendCommand: (command: string) => {
  const startTime = Date.now();
  const activeAgent = get().activeAgent;

  // ... execute command logic

  telemetry.trackEvent({
    name: 'CLICommandExecuted',
    properties: {
      commandType: detectCommandType(command),
      activeAgent,
      userId: useGameStore.getState().userId,
    },
    measurements: {
      executionTimeMs: Date.now() - startTime,
    },
  });
},

// Track agent switches
switchAgent: (agentId: string) => {
  const previousAgent = get().activeAgent;
  const sessionStart = get().agentSessionStart;

  telemetry.trackEvent({
    name: 'AgentSwitched',
    properties: {
      fromAgent: previousAgent,
      toAgent: agentId,
      userId: useGameStore.getState().userId,
    },
    measurements: {
      sessionDurationMs: Date.now() - sessionStart,
    },
  });

  // ... existing logic
},
```

### Backend WebSocket Tracking

**File:** `server/websocket.ts` (modify)

```typescript
import { telemetry } from './services/telemetry.js';

ws.on('connection', (socket) => {
  telemetry.trackEvent({
    name: 'WebSocketConnectionChanged',
    properties: {
      status: 'connected',
      userId: socket.id,
    },
  });

  socket.on('close', () => {
    telemetry.trackEvent({
      name: 'WebSocketConnectionChanged',
      properties: {
        status: 'disconnected',
        userId: socket.id,
      },
    });
  });
});
```

### Analytics Queries

**Most Used CLI Commands:**
```kql
customEvents
| where name == "CLICommandExecuted"
| summarize Count = count() by tostring(customDimensions.commandCategory)
| order by Count desc
```

**Agent Popularity:**
```kql
customEvents
| where name == "AgentSwitched"
| summarize Switches = count() by tostring(customDimensions.toAgent)
| order by Switches desc
```

**Agent Popularity by Repository:**
```kql
customEvents
| where name == "AgentSwitched"
| summarize Switches = count() by tostring(customDimensions.toAgent), tostring(customDimensions.repoName)
| order by repoName, Switches desc
```

**Average CLI Session Duration:**
```kql
customEvents
| where name == "CLISessionEnded"
| extend DurationMinutes = todouble(customMeasurements.sessionDurationMs) / 60000
| summarize 
    AvgDuration = avg(DurationMinutes),
    MedianDuration = percentile(DurationMinutes, 50)
```

**CLI Usage Comparison Across Repositories:**
```kql
customEvents
| where name == "CLICommandExecuted"
| summarize 
    TotalCommands = count(),
    UniqueUsers = dcount(tostring(customDimensions.userId))
    by tostring(customDimensions.repoName)
| order by TotalCommands desc
```

---

## In-App Feedback System

### Feedback UI Components

#### 1. Feedback Button Component

**File:** `src/components/feedback/FeedbackButton.tsx`

```typescript
import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { telemetry } from '../../services/telemetry';

interface FeedbackButtonProps {
  context: 'quest' | 'agent' | 'feature';
  contextId: string; // questId, agentId, or featureName
  contextName?: string;
}

export const FeedbackButton: React.FC<FeedbackButtonProps> = ({ 
  context, 
  contextId,
  contextName 
}) => {
  const [feedback, setFeedback] = useState<'positive' | 'negative' | null>(null);
  const [showTextInput, setShowTextInput] = useState(false);

  const handleFeedback = (type: 'positive' | 'negative') => {
    setFeedback(type);
    
    telemetry.trackEvent({
      name: 'FeedbackSubmitted',
      properties: {
        feedbackType: type,
        context,
        contextId,
        contextName: contextName || contextId,
        userId: useGameStore.getState().userId,
      },
    });

    // Show text input for negative feedback
    if (type === 'negative') {
      setShowTextInput(true);
    }
  };

  const submitTextFeedback = (text: string) => {
    telemetry.trackEvent({
      name: 'FeedbackTextSubmitted',
      properties: {
        feedbackType: feedback!,
        context,
        contextId,
        feedbackText: text,
        userId: useGameStore.getState().userId,
      },
    });

    setShowTextInput(false);
  };

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-gray-600">Was this helpful?</span>
      <button
        onClick={() => handleFeedback('positive')}
        className={`p-2 rounded ${feedback === 'positive' ? 'bg-green-100 text-green-600' : 'hover:bg-gray-100'}`}
        aria-label="Thumbs up"
      >
        <ThumbsUp size={18} />
      </button>
      <button
        onClick={() => handleFeedback('negative')}
        className={`p-2 rounded ${feedback === 'negative' ? 'bg-red-100 text-red-600' : 'hover:bg-gray-100'}`}
        aria-label="Thumbs down"
      >
        <ThumbsDown size={18} />
      </button>

      {showTextInput && (
        <FeedbackTextModal
          onSubmit={submitTextFeedback}
          onClose={() => setShowTextInput(false)}
        />
      )}
    </div>
  );
};
```

#### 2. Feedback Placement

- **Quest Completion Screen:** After completing a quest
- **Agent Chat:** After agent responses in CLI
- **Quest Detail Panel:** On quest cards
- **Settings/Help:** General app feedback

### Events to Track

#### 1. Feedback Submitted
```typescript
telemetry.trackEvent({
  name: 'FeedbackSubmitted',
  properties: {
    feedbackType: 'positive' | 'negative',
    context: 'quest' | 'agent' | 'feature',
    contextId: contextId,
    contextName: contextName,
    userId: userId,
  },
});
```

#### 2. Feedback Text Submitted
```typescript
telemetry.trackEvent({
  name: 'FeedbackTextSubmitted',
  properties: {
    feedbackType: 'positive' | 'negative',
    context: context,
    contextId: contextId,
    feedbackText: sanitizedText, // Strip PII
    userId: userId,
  },
});
```

### Analytics Queries

**Overall Satisfaction Score:**
```kql
customEvents
| where name == "FeedbackSubmitted"
| summarize 
    Positive = countif(customDimensions.feedbackType == "positive"),
    Negative = countif(customDimensions.feedbackType == "negative")
| extend SatisfactionScore = (Positive * 100.0) / (Positive + Negative)
```

**Satisfaction Score by Repository:**
```kql
customEvents
| where name == "FeedbackSubmitted"
| summarize 
    Positive = countif(customDimensions.feedbackType == "positive"),
    Negative = countif(customDimensions.feedbackType == "negative")
    by tostring(customDimensions.repoName)
| extend SatisfactionScore = (Positive * 100.0) / (Positive + Negative)
| order by SatisfactionScore desc
```

**Quest Satisfaction:**
```kql
customEvents
| where name == "FeedbackSubmitted" and customDimensions.context == "quest"
| summarize 
    Positive = countif(customDimensions.feedbackType == "positive"),
    Negative = countif(customDimensions.feedbackType == "negative")
    by tostring(customDimensions.contextName)
| extend SatisfactionScore = (Positive * 100.0) / (Positive + Negative)
| order by SatisfactionScore asc
```

**Negative Feedback Analysis:**
```kql
customEvents
| where name == "FeedbackTextSubmitted" and customDimensions.feedbackType == "negative"
| project 
    Repository = tostring(customDimensions.repoName),
    Context = tostring(customDimensions.context),
    ContextName = tostring(customDimensions.contextName),
    Feedback = tostring(customDimensions.feedbackText),
    Timestamp = timestamp
| order by Timestamp desc
```

**Repository Health Overview:**
```kql
customEvents
| where name == "FeedbackSubmitted"
| summarize 
    TotalFeedback = count(),
    PositiveCount = countif(customDimensions.feedbackType == "positive"),
    NegativeCount = countif(customDimensions.feedbackType == "negative"),
    UniqueUsers = dcount(tostring(customDimensions.userId))
    by tostring(customDimensions.repoName)
| extend SatisfactionScore = (PositiveCount * 100.0) / TotalFeedback
| order by SatisfactionScore desc
```

---

## Privacy & Compliance

### Data Collection Principles

1. **Minimize PII Collection:**
   - Use anonymized user IDs (UUIDs)
   - Do not collect emails, names, or identifying information
   - Strip sensitive data from command logs

2. **User Consent:**
   - Display privacy banner on first launch
   - Allow users to opt-out of telemetry
   - Provide clear privacy policy link

3. **Data Retention:**
   - Set Azure Application Insights retention to 90 days
   - Automatically purge old data
   - Export for long-term analytics if needed

4. **Compliance:**
   - **GDPR:** Right to erasure, data portability
   - **CCPA:** Opt-out mechanism
   - **Microsoft Privacy Principles:** Follow Microsoft's privacy guidelines

### Implementation

**File:** `src/components/PrivacyBanner.tsx`

```typescript
import React, { useState, useEffect } from 'react';
import { telemetry } from '../services/telemetry';

export const PrivacyBanner: React.FC = () => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('telemetryConsent');
    if (!consent) {
      setShow(true);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem('telemetryConsent', 'true');
    setShow(false);
  };

  const handleDecline = () => {
    localStorage.setItem('telemetryConsent', 'false');
    // Disable telemetry
    telemetry.disable();
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-gray-900 text-white p-4 z-50">
      <div className="container mx-auto flex items-center justify-between">
        <p className="text-sm">
          We use telemetry to improve Storm the Keep. Your data is anonymized and never shared.{' '}
          <a href="/privacy" className="underline">Learn more</a>
        </p>
        <div className="flex gap-4">
          <button onClick={handleDecline} className="px-4 py-2 bg-gray-700 rounded">
            Decline
          </button>
          <button onClick={handleAccept} className="px-4 py-2 bg-blue-600 rounded">
            Accept
          </button>
        </div>
      </div>
    </div>
  );
};
```

### Data Sanitization

**File:** `src/services/telemetry.ts` (add)

```typescript
function sanitizeCommand(command: string): string {
  // Remove potential secrets (API keys, tokens, passwords)
  return command
    .replace(/api[_-]?key[=:]\s*\S+/gi, 'api_key=***')
    .replace(/token[=:]\s*\S+/gi, 'token=***')
    .replace(/password[=:]\s*\S+/gi, 'password=***')
    .replace(/secret[=:]\s*\S+/gi, 'secret=***');
}

function sanitizeFeedback(text: string): string {
  // Remove email addresses and potential PII
  return text
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[EMAIL]')
    .replace(/\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g, '[PHONE]'); // US phone numbers
}
```

---

## Implementation Roadmap

### Phase 1: Foundation (Week 1-2)

**Goals:** Set up Azure Application Insights and OpenTelemetry infrastructure

- [ ] Create Azure Application Insights resource
- [ ] Install OTEL dependencies (frontend & backend)
- [ ] Implement backend instrumentation (`server/telemetry/instrumentation.ts`)
- [ ] Implement frontend instrumentation (`src/telemetry/instrumentation.ts`)
- [ ] Create custom telemetry service (`src/services/telemetry.ts`)
- [ ] Test automatic instrumentation (HTTP requests, errors)
- [ ] Set up environment variables for connection strings
- [ ] Verify data flow in Azure portal

**Success Criteria:**
- ✅ HTTP requests automatically traced
- ✅ Errors automatically captured
- ✅ Frontend and backend traces correlated
- ✅ Data visible in Azure Application Insights

---

### Phase 2: Quest Telemetry (Week 3)

**Goals:** Track quest lifecycle and user progression

- [ ] Add telemetry to `gameStore.ts` (startQuest, completeQuest, abandonQuest)
- [ ] Add objective tracking
- [ ] Create KQL queries for quest analytics
- [ ] Build quest analytics dashboard in Azure
- [ ] Test quest tracking end-to-end

**Success Criteria:**
- ✅ Quest start/complete/abandon events tracked
- ✅ Objective completion tracked
- ✅ Dashboard shows quest completion rates
- ✅ Dashboard shows average quest durations

---

### Phase 3: CLI Telemetry (Week 4)

**Goals:** Track CLI usage and agent interactions

- [ ] Add telemetry to `cliStore.ts` (command execution, agent switching)
- [ ] Add WebSocket connection tracking
- [ ] Create command sanitization logic
- [ ] Create KQL queries for CLI analytics
- [ ] Build CLI analytics dashboard

**Success Criteria:**
- ✅ CLI commands tracked (sanitized)
- ✅ Agent switches tracked
- ✅ Dashboard shows command usage patterns
- ✅ Dashboard shows agent popularity

---

### Phase 4: Feedback System (Week 5)

**Goals:** Implement in-app feedback collection

- [ ] Create `FeedbackButton` component
- [ ] Add feedback buttons to quest completion screens
- [ ] Add feedback to agent interactions
- [ ] Create feedback text modal
- [ ] Implement feedback text sanitization
- [ ] Create KQL queries for feedback analytics
- [ ] Build feedback dashboard

**Success Criteria:**
- ✅ Thumbs up/down tracked
- ✅ Text feedback collected
- ✅ Dashboard shows satisfaction scores
- ✅ Negative feedback visible for review

---

### Phase 5: Privacy & Compliance (Week 6)

**Goals:** Implement privacy controls and compliance features

- [ ] Create `PrivacyBanner` component
- [ ] Implement opt-out mechanism
- [ ] Add data sanitization to all tracked events
- [ ] Create privacy policy page
- [ ] Configure data retention policies in Azure
- [ ] Add telemetry toggle to settings

**Success Criteria:**
- ✅ Users can opt-out of telemetry
- ✅ PII is sanitized from all events
- ✅ Privacy policy accessible
- ✅ Data retention set to 90 days

---

### Phase 6: Alerts & Monitoring (Week 7)

**Goals:** Set up proactive monitoring and alerting

- [ ] Create alerts for error rate spikes
- [ ] Create alerts for performance degradation
- [ ] Create alerts for low quest completion rates
- [ ] Set up weekly telemetry summary emails
- [ ] Create availability tests for uptime monitoring

**Success Criteria:**
- ✅ Alerts configured and tested
- ✅ Team receives notifications for issues
- ✅ Weekly summary emails sent

---

### Phase 7: Advanced Analytics (Week 8+)

**Goals:** Build advanced analytics and retention tracking

- [ ] Implement user cohort tracking
- [ ] Build retention dashboard (Day 1, 7, 30)
- [ ] Create funnel analysis for onboarding flow
- [ ] Set up custom workbooks for product insights
- [ ] Integrate with Azure DevOps for deployment tracking

**Success Criteria:**
- ✅ Retention metrics visible
- ✅ Cohort analysis available
- ✅ Funnel analysis shows drop-off points

---

## Cost Estimation

### Azure Application Insights Pricing

**Pricing Model:** Pay-as-you-go based on data ingestion

- **Free Tier:** 1 GB/month included
- **Standard Pricing:** $2.30 per GB (after free tier)
- **Data Retention:** 90 days included, $0.10 per GB/month for extended retention

### Estimated Costs

**Assumptions:**
- 100 active users per month
- Average 50 events per user per session
- Average 2 sessions per user per month
- Each event ~1 KB

**Calculation:**
```
Events per month = 100 users × 50 events × 2 sessions = 10,000 events
Data ingestion = 10,000 events × 1 KB = ~10 MB/month
```

**Monthly Cost: FREE** (well under 1 GB free tier)

**At Scale (1,000 users):**
```
Events per month = 1,000 users × 50 events × 2 sessions = 100,000 events
Data ingestion = 100,000 events × 1 KB = ~100 MB/month
```

**Monthly Cost: FREE** (still under 1 GB free tier)

**At Larger Scale (10,000 users):**
```
Events per month = 10,000 users × 50 events × 2 sessions = 1,000,000 events
Data ingestion = 1,000,000 events × 1 KB = ~1 GB/month
```

**Monthly Cost: FREE** (at free tier limit)

**At Enterprise Scale (100,000 users):**
```
Events per month = 100,000 users × 50 events × 2 sessions = 10,000,000 events
Data ingestion = 10,000,000 events × 1 KB = ~10 GB/month
```

**Monthly Cost: ~$20-25/month** (9 GB × $2.30)

### Cost Optimization Strategies

1. **Sampling:** Use adaptive sampling to reduce data volume (1% sampling can reduce costs by 99%)
2. **Filtering:** Filter noisy events (e.g., overly frequent WebSocket pings)
3. **Aggregation:** Pre-aggregate metrics before sending
4. **Retention:** Use default 90-day retention, archive older data to Azure Storage ($0.02/GB/month)

---

## Comparison with Alternatives

### Azure App Insights vs. Prometheus

| Criteria | Azure App Insights | Prometheus + Grafana |
|----------|-------------------|----------------------|
| **Setup Complexity** | ⭐⭐⭐⭐⭐ Low | ⭐⭐ Medium-High |
| **Automatic Instrumentation** | ✅ Yes | ❌ No |
| **Distributed Tracing** | ✅ Yes | ⚠️ Via Tempo/Jaeger |
| **Custom Events** | ✅ Easy | ⚠️ Limited |
| **Cost (100 users)** | $0 | $5-10/month (hosting) |
| **Cost (10,000 users)** | $0 | $20-30/month |
| **Azure Integration** | ⭐⭐⭐⭐⭐ Native | ⭐⭐ Managed service available |
| **Querying** | ⭐⭐⭐⭐ KQL | ⭐⭐⭐ PromQL |
| **Dashboards** | ⭐⭐⭐⭐ Built-in | ⭐⭐⭐⭐⭐ Grafana |
| **Alerting** | ⭐⭐⭐⭐ Built-in | ⭐⭐⭐⭐ AlertManager |
| **Learning Curve** | ⭐⭐⭐ Moderate | ⭐⭐ Steep |

**Verdict:** Azure Application Insights is the clear winner for application-level telemetry with automatic instrumentation, easy custom events, and Azure integration.

---

## Conclusion

### Summary

The recommended telemetry solution for Storm the Keep is **Azure Application Insights with OpenTelemetry SDK**. This combination provides:

1. **Comprehensive Coverage:** Automatic instrumentation for 80% of telemetry needs
2. **Azure Native:** Seamless integration with Microsoft ecosystem
3. **Cost-Effective:** Free for small-medium scale, predictable costs at scale
4. **Vendor Flexibility:** OTEL provides portability if needed
5. **Developer-Friendly:** Easy SDK integration, rich query language
6. **Privacy-Compliant:** Built-in tools for data retention and compliance

### Key Features Delivered

✅ **Quest Completion Tracking:** Full lifecycle tracking with drop-off analysis  
✅ **CLI Usage Tracking:** Command patterns, agent popularity, session analytics  
✅ **User Feedback:** In-app thumbs up/down with text feedback  
✅ **Retention Metrics:** Cohort analysis and retention tracking  
✅ **Performance Monitoring:** Automatic APM with error tracking  
✅ **Privacy Controls:** Opt-out, data sanitization, GDPR compliance  

### Next Steps

1. **Approval:** Get stakeholder approval for Azure Application Insights resource
2. **Azure Setup:** Provision Application Insights resource, obtain connection string
3. **Implementation:** Follow Phase 1 roadmap to implement core infrastructure
4. **Iteration:** Roll out phases 2-7 incrementally
5. **Review:** Monthly review of telemetry data and dashboard refinement

### Additional Resources

- [Azure Application Insights Documentation](https://learn.microsoft.com/en-us/azure/azure-monitor/app/app-insights-overview)
- [OpenTelemetry JavaScript Documentation](https://opentelemetry.io/docs/instrumentation/js/)
- [KQL Query Language Reference](https://learn.microsoft.com/en-us/azure/data-explorer/kusto/query/)
- [Azure Monitor Pricing](https://azure.microsoft.com/en-us/pricing/details/monitor/)

---

**Document Status:** ✅ Complete  
**Review Date:** February 2026  
**Next Review:** March 2026
