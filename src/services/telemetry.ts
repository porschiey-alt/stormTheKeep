import { trace, context, SpanStatusCode } from '@opentelemetry/api';
import { ApplicationInsights } from '@microsoft/applicationinsights-web';

const tracer = trace.getTracer('storm-the-keep');

export interface TelemetryEvent {
  name: string;
  properties?: Record<string, string | number | boolean>;
  measurements?: Record<string, number>;
}

interface RepositoryContext {
  repoName: string;
  repoUrl: string;
  environment: string;
}

class TelemetryService {
  private client?: ApplicationInsights;
  private repositoryContext?: RepositoryContext;
  private enabled: boolean = false;
  private consentGiven: boolean = false;

  constructor() {
    // Check if user has given consent
    this.checkConsent();
    
    if (this.consentGiven) {
      this.initializeFromConfig();
    }
  }

  private async initializeFromConfig(retries = 3): Promise<void> {
    try {
      // Load connection string from config.json
      const response = await fetch('/api/config');
      
      if (!response.ok) {
        // Server may not be ready yet — retry after a delay
        if (retries > 0) {
          console.warn(`⚠️  Config endpoint returned ${response.status}, retrying in 2s... (${retries} retries left)`);
          await new Promise(resolve => setTimeout(resolve, 2000));
          return this.initializeFromConfig(retries - 1);
        }
        console.warn('⚠️  Config endpoint not available - telemetry disabled');
        return;
      }

      const config = await response.json();
      
      const connectionString = config.stkTelemetry;
      
      if (!connectionString) {
        console.warn('⚠️  Application Insights not configured - "stkTelemetry" missing from config.json');
        return;
      }

      this.client = new ApplicationInsights({
        config: {
          connectionString,
          enableAutoRouteTracking: true,
          disableAjaxTracking: false,
          disableFetchTracking: false,
          disableExceptionTracking: false,
          extensionConfig: {
            ['AppInsightsCfgSyncPlugin']: {
              cfgUrl: '',
              blkCdnCfg: true,
            } as Record<string, unknown>,
          },
        },
      });

      this.client.loadAppInsights();

      this.enabled = true;
      await this.loadRepositoryContext();

      // Register a telemetry initializer so that ALL telemetry items
      // (page views, dependencies, exceptions, traces, etc.) carry
      // the repository context — not just custom events/metrics.
      this.client.addTelemetryInitializer((item) => {
        const baseProps = this.getBaseProperties();
        item.baseData = item.baseData || {};
        item.baseData.properties = {
          ...baseProps,
          ...item.baseData.properties,
        };
      });
    } catch (error) {
      console.warn('⚠️  Failed to initialize telemetry:', error);
    }
  }

  private checkConsent(): void {
    const consent = localStorage.getItem('telemetryConsent');
    this.consentGiven = consent === 'true'; // Only enable if user has explicitly accepted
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
    if (!this.enabled || !this.client || !this.consentGiven) return;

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
    if (!this.enabled || !this.client || !this.consentGiven) return;

    this.client.trackMetric({
      name,
      average: value,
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
    if (!this.enabled || !this.consentGiven) {
      return operation();
    }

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

  /**
   * Disable telemetry (for opt-out)
   */
  disable(): void {
    this.enabled = false;
    this.consentGiven = false;
    localStorage.setItem('telemetryConsent', 'false');
  }

  /**
   * Enable telemetry (for opt-in)
   */
  enable(): void {
    this.consentGiven = true;
    localStorage.setItem('telemetryConsent', 'true');
    
    if (!this.enabled) {
      this.initializeFromConfig();
    }
  }

  /**
   * Check if telemetry is enabled
   */
  isEnabled(): boolean {
    return this.enabled && this.consentGiven;
  }
}

export const telemetry = new TelemetryService();
