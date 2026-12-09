/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __BUILD_TIME__: string;

interface ImportMetaEnv {
  /** Phase 5: the reminder server's origin (build time). Unset: reminders are off and the app makes no network calls. */
  readonly VITE_PUSH_ORIGIN?: string;
  /** Phase 5: the VAPID public key (base64url) the browser subscribes with. Public by design. */
  readonly VITE_VAPID_PUBLIC_KEY?: string;
}
