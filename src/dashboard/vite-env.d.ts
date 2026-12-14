/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The dashboard's display name (.env / .env.local). */
  readonly VITE_APP_NAME?: string;
  /** The public URL the dashboard is served from, e.g. https://analytics.example.com (.env.local). */
  readonly VITE_APP_URL?: string;
}
