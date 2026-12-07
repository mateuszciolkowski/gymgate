import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

// The BPMN viewer of docs/processes (make processes-view). A dev-only page with its own root:
// the app build (../vite.config.ts) never sees it, so bpmn-js stays out of the bundle.
const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PROCESSES_DIR = process.env.PROCESSES_DIR || `${REPO_ROOT}docs/processes`;

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: { alias: { '@processes': PROCESSES_DIR } },
  server: { port: 5174, fs: { allow: [REPO_ROOT, PROCESSES_DIR] } },
});
