export {};

declare global {
  interface Window {
    tradux: {
      getAppVersion(): Promise<string>;
    };
  }
}
