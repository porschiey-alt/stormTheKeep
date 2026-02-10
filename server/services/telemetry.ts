import appInsights from 'applicationinsights';
import fs from 'fs/promises';
import { resolveConfigPath } from '../utils/configPath.js';

interface RepositoryContext {
  repoName: string;
  repoUrl: string;
  environment: string;
}

interface TelemetryEvent {
  name: string;
  properties?: Record<string, string | number | boolean>;
  measurements?: Record<string, number>;
}

class BackendTelemetryService {
  private client?: appInsights.TelemetryClient;
  private repositoryContext?: RepositoryContext;
  private enabled: boolean = false;

  async initialize() {
    try {
      // Load connection string from config.json
      const configPath = await resolveConfigPath('config.json');
      const configData = await fs.readFile(configPath, 'utf-8');
      const config = JSON.parse(configData);
      
      const connectionString = config.stkTelemetry;
      
      if (!connectionString) {
        console.warn('⚠️  Application Insights not configured - telemetry disabled');
        console.warn('   Set "stkTelemetry" in config.json to enable telemetry');
        return;
      }

      appInsights
        .setup(connectionString)
        .setAutoCollectRequests(true)
        .setAutoCollectPerformance(false, false)
        .setAutoCollectExceptions(true)
        .setAutoCollectConsole(true, true);
      
      appInsights.start();
      
      this.client = appInsights.defaultClient;
      this.enabled = true;
      await this.loadRepositoryContext();

      // Register a telemetry processor so that ALL telemetry items
      // (requests, traces, exceptions, dependencies, etc.) carry
      // the repository context — not just custom events/metrics.
      this.client.addTelemetryProcessor((envelope) => {
        const baseProps = this.getBaseProperties();
        const data = envelope.data?.baseData;
        if (data) {
          data.properties = {
            ...baseProps,
            ...data.properties,
          };
        }
        return true; // continue sending the item
      });
      
      console.log('✅ Backend telemetry service initialized');
    } catch (error) {
      console.warn('⚠️  Failed to initialize telemetry:', error);
    }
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
      console.warn('⚠️  Failed to load repository context for telemetry:', error);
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
    if (!this.enabled || !this.client) return;

    const properties: Record<string, string> = {
      ...this.getBaseProperties(),
    };

    // Convert all event properties to strings for Application Insights
    if (event.properties) {
      for (const [key, value] of Object.entries(event.properties)) {
        properties[key] = String(value);
      }
    }

    this.client.trackEvent({
      name: event.name,
      properties,
      measurements: event.measurements,
    });
  }

  /**
   * Track a metric with automatic repository context
   */
  trackMetric(name: string, value: number, properties?: Record<string, string>): void {
    if (!this.enabled || !this.client) return;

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
   * Get the repository context for this telemetry instance
   */
  getRepositoryContext(): RepositoryContext | undefined {
    return this.repositoryContext;
  }
}

export const backendTelemetry = new BackendTelemetryService();
