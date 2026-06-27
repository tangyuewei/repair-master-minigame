import type { AnalyticsEvent, AnalyticsEventName } from '../domain/types.ts';

export class Analytics {
  private readonly events: AnalyticsEvent[] = [];
  private readonly sink?: (event: AnalyticsEvent) => void;

  constructor(sink?: (event: AnalyticsEvent) => void) {
    this.sink = sink;
  }

  track(name: AnalyticsEventName, payload: Record<string, string | number | boolean> = {}): void {
    const event: AnalyticsEvent = {
      name,
      timestamp: Date.now(),
      payload,
    };

    this.events.push(event);
    this.sink?.(event);
  }

  all(): readonly AnalyticsEvent[] {
    return [...this.events];
  }
}
