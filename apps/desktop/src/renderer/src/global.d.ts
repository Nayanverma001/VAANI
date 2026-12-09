import type { FlowDesktopApi } from "../../shared/ipc.js";

declare global {
  interface Window {
    flowApi: FlowDesktopApi;
  }
}
