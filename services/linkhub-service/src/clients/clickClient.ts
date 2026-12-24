export interface ClickEvent {
  linkId: string;
  linkLabel: string;
  clickedAt: string;
  country: string;
  device: string;
}

export interface ClickReporter {
  report(event: ClickEvent): Promise<void>;
}

export class HttpClickReporter implements ClickReporter {
  constructor(
    private readonly baseUrl: string,
    private readonly internalKey: string,
    private readonly timeoutMs: number
  ) {}

  async report(event: ClickEvent): Promise<void> {
    const response = await fetch(`${this.baseUrl}/clicks`, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Key': this.internalKey },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    void response.body?.cancel().catch(() => {});
    if (!response.ok) throw new Error(`Click intake returned HTTP ${response.status}`);
  }
}
