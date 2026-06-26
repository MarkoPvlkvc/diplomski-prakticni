export interface JobEventEmitter {
  event(name: string, data: unknown): void;
  readonly closed: boolean;
}
