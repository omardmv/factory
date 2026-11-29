// Usage: node slack/bench-push.mjs — one pushUpdates() tick over 60 open tasks whose detail endpoint takes 10 ms
// (fake agents API and Slack on localhost). The tick fetches /tasks/<id> for every open task.
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
const listen = (h) => new Promise((r) => { const s = createServer(h).listen(0, '127.0.0.1', () => r(s)); });
const N = 60, tasks = Array.from({ length: N }, (_, i) => ({ id: `2611${i}-abc`, project: 'shop', title: 't', kind: 'change', phase: 'run', status: 'working', messages: [{ from: 'you', text: 'x' }] }));
let hits = 0;
const agentsSrv = await listen((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  if (req.url === '/tasks') return res.end(JSON.stringify(tasks));
  hits++; const t = tasks.find((x) => req.url === `/tasks/${x.id}`);
  setTimeout(() => res.end(JSON.stringify(t ?? {})), 10);
});
const slackSrv = await listen((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true}'); });
const dir = mkdtempSync(`${tmpdir()}/bench-`);
for (const [f, v] of Object.entries({ 'slack-bot-token': 'x', 'slack-app-token': 'x', 'agents-token': 'x' })) writeFileSync(`${dir}/${f}`, v);
Object.assign(process.env, { SECRETS_DIR: dir, BOT_STATE: `${dir}/state.json`, SLACK_API: `http://127.0.0.1:${slackSrv.address().port}`, AGENTS_API: `http://127.0.0.1:${agentsSrv.address().port}`, FACTS_FILE: `${dir}/none.json` });
const bot = await import('./bot.mjs');
bot.state.owner = 'U1';
await bot.pushUpdates();
for (let k = 0; k < 4; k++) { hits = 0; const t = process.hrtime.bigint(); await bot.pushUpdates(); console.log('tick', (Number(process.hrtime.bigint() - t) / 1e6).toFixed(0), 'ms,', hits, 'detail fetches'); }
process.exit(0);
