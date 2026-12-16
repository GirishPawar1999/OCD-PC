import { WebWorkerMLCEngineHandler } from 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';
let handler;
handler = new WebWorkerMLCEngineHandler();
self.onmessage = m => handler.onmessage(m);
