import { start } from './sign-off.js';

// Listeners must be registered synchronously on every service worker start.
start(chrome);
