export {};
declare global {
  interface Window {
    readonly arDesktop?: {
      requestCamera(): Promise<boolean>;
      cameraStopped(): void;
      onMinimizeStop(callback: () => void): () => void;
    };
  }
}
