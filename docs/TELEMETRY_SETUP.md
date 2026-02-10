# Telemetry Setup for Storm the Keep

This document provides instructions for setting up and configuring telemetry for Storm the Keep.

## Overview

Storm the Keep uses Azure Application Insights for telemetry tracking. The implementation includes:

- **Custom event tracking** for quest completion, CLI usage, and user feedback
- **Repository context tracking** to identify which parent repository the app is running in
- **Privacy controls** with opt-in/opt-out consent management

## Prerequisites

1. **Azure Account**: You need an Azure subscription to create an Application Insights resource
2. **Application Insights Resource**: Create a resource in the Azure Portal

## Setting up Azure Application Insights

### 1. Create Application Insights Resource

1. Go to [Azure Portal](https://portal.azure.com)
2. Click "Create a resource"
3. Search for "Application Insights"
4. Fill in the details:
   - **Name**: `storm-the-keep-telemetry` (or your preferred name)
   - **Region**: Choose your preferred region
   - **Resource Group**: Create new or use existing
5. Click "Review + Create" then "Create"

### 2. Get Connection String

1. Once the resource is created, navigate to it
2. Go to **Settings** → **Properties** (or look in the Overview page)
3. Copy the **Connection String** (format: `InstrumentationKey=...;IngestionEndpoint=...`)

### 3. Configure in config.json

Add the connection string to your config.json file:

```json
{
  "repo": {
    "name": "Your Repository",
    "repoUrl": "https://github.com/your-org/your-repo"
  },
  "stkTelemetry": "InstrumentationKey=...;IngestionEndpoint=..."
}
```

**Note**: The connection string is **not a secret**. Application Insights connection strings are designed to be included in client-side code and are safe to commit to your repository.

## What Gets Tracked

- ✅ Quest started (with quest ID, user ID)
- ✅ Quest completed (with duration, attempts, XP earned)
- ✅ Objective completed (with quest ID, objective ID)

### CLI Telemetry

- ✅ Agent switched (from/to agent, user ID)
- ✅ WebSocket connection status (connected/disconnected)

### Feedback Telemetry

- ✅ Feedback submitted (positive/negative, context, user ID)
- ✅ Feedback text submitted (for negative feedback with additional details)

### Repository Context

Every telemetry event automatically includes:
- `repoName` - Name of the parent repository from config.json
- `repoUrl` - URL of the parent repository
- `environment` - Environment identifier (defaults to repo name)

This enables filtering and comparison across different installations of Storm the Keep.

## Privacy & Compliance

### User Consent

- A privacy banner is shown to users on first visit
- Users can accept or decline telemetry tracking
- Consent choice is stored in localStorage
- Users can change their preference in Settings

### Data Collected

- ✅ Anonymized user IDs (no PII)
- ✅ Quest and objective IDs
- ✅ Agent IDs and interactions
- ✅ Feedback text (sanitized)
- ❌ No emails, names, or personal information
- ❌ No code or repository content

### Opt-Out

Users can opt-out of telemetry in two ways:
1. Click "Decline" on the privacy banner
2. Toggle telemetry off in Settings (when implemented)

## Viewing Telemetry Data

### Azure Portal

1. Go to your Application Insights resource
2. Navigate to **Monitoring** → **Logs**
3. Use KQL (Kusto Query Language) to query events

### Example Queries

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

**Agent Popularity:**
```kql
customEvents
| where name == "AgentSwitched"
| summarize Switches = count() by tostring(customDimensions.toAgent)
| order by Switches desc
```

**Feedback Sentiment:**
```kql
customEvents
| where name == "FeedbackSubmitted"
| summarize 
    Positive = countif(customDimensions.feedbackType == "positive"),
    Negative = countif(customDimensions.feedbackType == "negative")
| extend SatisfactionScore = (Positive * 100.0) / (Positive + Negative)
```

**Repository Comparison:**
```kql
customEvents
| where name == "QuestCompleted"
| extend DurationMinutes = todouble(customMeasurements.totalTimeSeconds) / 60
| summarize 
    TotalQuests = count(),
    AvgDuration = avg(DurationMinutes)
    by tostring(customDimensions.repoName)
| order by TotalQuests desc
```

## Development

### Running Without Telemetry

Telemetry is optional. If you don't set the `stkTelemetry` field in config.json, the app will run normally with telemetry disabled. You'll see console warnings:

```
⚠️  Application Insights not configured - telemetry disabled
   Set "stkTelemetry" in config.json to enable telemetry
```

### Testing Telemetry Locally

1. Add the connection string to your config.json as described above
2. Run the app: `npm run dev`
3. Perform actions (start quests, switch agents, submit feedback)
4. Check Azure Portal → Application Insights → Live Metrics for real-time events
5. Use Logs (KQL) to query historical events (may take 1-2 minutes to appear)

## Troubleshooting

### Events Not Appearing in Azure

1. **Check connection string**: Ensure it's correctly set in config.json under "stkTelemetry"
2. **Check console**: Look for telemetry initialization messages
3. **Wait**: Events may take 1-2 minutes to appear in Azure Portal
4. **Check consent**: Ensure user has accepted telemetry in the app

### Performance Impact

Telemetry is designed to have minimal performance impact:
- Events are batched and sent asynchronously
- No telemetry failures will affect app functionality
- Overhead is typically < 5ms per event

## Cost Estimation

Azure Application Insights pricing:
- **Free tier**: 1 GB/month included
- **Standard pricing**: $2.30 per GB after free tier

Estimated usage:
- 100 users/month: ~10 MB (FREE)
- 1,000 users/month: ~100 MB (FREE)
- 10,000 users/month: ~1 GB (FREE)
- 100,000 users/month: ~10 GB (~$20-25/month)

## Support

For questions or issues:
1. Check the [telemetry implementation plan](../research/telemetry-implementation-plan.md)
2. Review Azure Application Insights [documentation](https://learn.microsoft.com/en-us/azure/azure-monitor/app/app-insights-overview)
3. Open an issue in the repository
