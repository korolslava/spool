import type { SpoolApi } from '@shared/ipc';

declare global {
  interface Window {
    spool: SpoolApi;
  }
}

export {};
