'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const SCRIPT = path.join(__dirname, '..', 'hooks', 'memag.js');
const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;

function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memag-'));
  execFileSync('git', ['init', '-q', dir]);
  return dir;
}
function cli(dir, name) {
  return spawnSync('node', [SCRIPT, name], { cwd: dir, env, encoding: 'utf8' });
}
function fire(dir, tool, session_id, hook_event_name, extra = {}) {
  const r = spawnSync('node', [SCRIPT, 'hook', tool],
    { env, encoding: 'utf8', input: JSON.stringify({ session_id, cwd: dir, hook_event_name, ...extra }) });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!/^[[{]/.test(r.stdout), 'Codex would read this as JSON');
  assert.ok(r.stdout.length < 9000, `brief too long: ${r.stdout.length}`);
  return r.stdout;
}
const prompt = (dir, tool, s, text, extra) => fire(dir, tool, s, 'UserPromptSubmit', { prompt: text, ...extra });
const reply = (dir, tool, s, text) => fire(dir, tool, s, 'Stop', { last_assistant_message: text });
// Make everything recorded so far look `minutes` old.
function age(dir, minutes, transcript) {
  const file = path.join(dir, '.memag', 'log.jsonl');
  const back = (t) => new Date(Date.parse(t) - minutes * 60000).toISOString();
  fs.writeFileSync(file, log(dir).trim().split('\n').map((l) => JSON.parse(l)).map((e) => `${JSON.stringify({ ...e, t: back(e.t) })}\n`).join(''));
  if (transcript) { const old = new Date(Date.now() - minutes * 60000); fs.utimesSync(transcript, old, old); }
}
const log = (dir) => fs.readFileSync(path.join(dir, '.memag', 'log.jsonl'), 'utf8');

test('does nothing in a project that never ran recall', () => {
  const dir = project();
  assert.equal(fire(dir, 'claude', 'a', 'SessionStart', { source: 'startup' }), '');
  assert.equal(prompt(dir, 'claude', 'a', 'hello'), '');
  assert.ok(!fs.existsSync(path.join(dir, '.memag')));
});

test('Claude hits its limit mid-turn, Codex continues, the same Claude session catches up', () => {
  const dir = project();
  assert.equal(cli(dir, 'on').status, 0);
  assert.equal(execFileSync('git', ['-C', dir, 'status', '--short'], { encoding: 'utf8' }), '', '.memag must stay out of git');

  prompt(dir, 'claude', 'c1', 'Use Postgres for storage');
  reply(dir, 'claude', 'c1', 'Done, Postgres it is.');
  const transcript = path.join(os.tmpdir(), `memag-claude-${process.pid}.jsonl`);
  prompt(dir, 'claude', 'c1', 'Now build the login page', { transcript_path: transcript });
  const at = (ms) => new Date(Date.now() + ms).toISOString();
  fs.writeFileSync(transcript, [
    { type: 'assistant', timestamp: at(-3600000), message: { content: [{ type: 'text', text: 'an older turn' }] } },
    { type: 'assistant', timestamp: at(5), message: { content: [{ type: 'text', text: 'Form is ready, next is validation.' }] } },
    { type: 'assistant', timestamp: at(6), message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: 'src/login.ts' } }] } },
    'not an object',
  ].map((l) => JSON.stringify(l)).join('\n'));
  fire(dir, 'claude', 'c1', 'StopFailure', { error: 'rate_limit', last_assistant_message: "You've hit your session limit · resets 2:40pm" });

  const seen = fire(dir, 'codex', 'x1', 'SessionStart', { source: 'startup' });
  for (const part of ['Use Postgres', 'Unfinished work (Claude Code', 'resets 2:40pm', 'Now build the login page',
    'Form is ready, next is validation.', 'src/login.ts']) assert.ok(seen.includes(part), `missing: ${part}\n${seen}`);
  assert.ok(!seen.includes('an older turn'));

  assert.equal(prompt(dir, 'codex', 'x1', 'continue'), '', 'nothing new since the start brief');
  reply(dir, 'codex', 'x1', 'Validation is finished.');

  const back = prompt(dir, 'claude', 'c1', 'what changed?');
  assert.ok(back.includes('Validation is finished.'));
  assert.ok(!back.includes('Use Postgres'), 'Claude already knows its own turns');
  assert.equal(prompt(dir, 'claude', 'c1', 'ok'), '', 'news is told once');
});

test('Codex is cut off with no event at all, Claude still sees the work', () => {
  const dir = project();
  cli(dir, 'on');
  const transcript = path.join(os.tmpdir(), `memag-codex-${process.pid}.jsonl`);
  prompt(dir, 'codex', 'x', 'Add the export button', { transcript_path: transcript });
  const timestamp = new Date(Date.now() + 5).toISOString();
  fs.writeFileSync(transcript, [
    { timestamp, type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Button added, wiring CSV.' }] } },
    { timestamp, type: 'response_item', payload: { type: 'custom_tool_call', name: 'exec', input: 'npm test' } },
  ].map((l) => JSON.stringify(l)).join('\n'));
  age(dir, 10, transcript);
  const seen = fire(dir, 'claude', 'c', 'SessionStart', { source: 'startup' });
  assert.match(seen, /Unfinished work \(Codex/);
  assert.match(seen, /continue the unfinished work/);
  assert.match(seen, /Button added, wiring CSV\./);
  assert.match(seen, /npm test/);
});

test('an ordinary switch, with nothing cut off, and a new chat in the same tool', () => {
  const dir = project();
  cli(dir, 'on');
  prompt(dir, 'claude', 'c1', 'Add a dark theme');
  reply(dir, 'claude', 'c1', 'Dark theme added.');
  for (const [tool, s] of [['codex', 'x'], ['claude', 'c2']]) {
    const seen = fire(dir, tool, s, 'SessionStart', { source: 'startup' });
    assert.ok(seen.includes('Dark theme added.') && seen.includes('If it is something new, just do that'));
    assert.ok(!/Unfinished work|Work in progress/.test(seen), 'finished work must not look unfinished');
  }
});

test('two tools open at once: each hears about the other, and is told not to take over running work', () => {
  const dir = project();
  cli(dir, 'on');
  prompt(dir, 'claude', 'c', 'Rewrite the API');
  const seen = fire(dir, 'codex', 'x', 'SessionStart', { source: 'startup' });
  assert.match(seen, /Work in progress \(Claude Code[\s\S]*Rewrite the API[\s\S]*do not repeat its task/);
  assert.ok(!seen.includes('continue the unfinished work'));
  prompt(dir, 'codex', 'x', 'Write the docs');
  reply(dir, 'claude', 'c', 'API rewritten.');
  reply(dir, 'codex', 'x', 'Docs written.');
  assert.match(prompt(dir, 'codex', 'x', 'next'), /API rewritten\./);
  assert.match(prompt(dir, 'claude', 'c', 'next'), /Docs written\./);
});

test('Claude exits before its limit hook is recorded: the reason comes from the transcript', () => {
  const dir = project();
  cli(dir, 'on');
  const transcript = path.join(os.tmpdir(), `memag-limit-${process.pid}.jsonl`);
  prompt(dir, 'claude', 'c', 'Build the invoice page', { transcript_path: transcript });
  fs.writeFileSync(transcript, JSON.stringify({ type: 'assistant', isApiErrorMessage: true, error: 'rate_limit',
    timestamp: new Date(Date.now() + 5).toISOString(), message: { content: [{ type: 'text', text: "You've hit your weekly limit · resets Dec 8" }] } }));
  assert.match(fire(dir, 'codex', 'x', 'SessionStart', { source: 'startup' }), /stopped: You've hit your weekly limit/);
});

test('an edit to STATE.md by a tool without hooks is told once', () => {
  const dir = project();
  cli(dir, 'on');
  prompt(dir, 'claude', 'c', 'hi');
  reply(dir, 'claude', 'c', 'hello');
  const state = path.join(dir, '.memag', 'STATE.md');
  fs.writeFileSync(state, '# Goal\nShip from Cursor\n');
  const later = new Date(Date.now() + 50);
  fs.utimesSync(state, later, later);
  while (Date.now() <= later.getTime() + 5);
  assert.match(prompt(dir, 'claude', 'c', 'next'), /edited outside[\s\S]*Ship from Cursor/);
  reply(dir, 'claude', 'c', 'ok');
  assert.equal(prompt(dir, 'claude', 'c', 'again'), '');
});

test('agents adds one section to AGENTS.md and keeps what was there', () => {
  const dir = project();
  const file = path.join(dir, 'AGENTS.md');
  fs.writeFileSync(file, '# Rules\nUse tabs.\n');
  cli(dir, 'agents');
  const once = fs.readFileSync(file, 'utf8');
  assert.ok(once.startsWith('# Rules\nUse tabs.\n') && once.includes('.memag/STATE.md'));
  cli(dir, 'agents');
  assert.equal(fs.readFileSync(file, 'utf8'), once);
});

test('OpenCode events are recorded, and a retry on a limit counts as cut off', async () => {
  const dir = project();
  cli(dir, 'on');
  prompt(dir, 'claude', 'c', 'Use SQLite');
  reply(dir, 'claude', 'c', 'Noted.');
  const { Memag } = await import('../opencode/memag.mjs');
  const client = { session: { get: async ({ path: p }) => ({ data: p.id === 'sub' ? { parentID: 'o' } : {} }) } };
  const plugin = await Memag({ client, directory: dir });
  const ask = async (id, text) => {
    const parts = [{ id: 'prt_1', type: 'text', text }];
    await plugin['chat.message']({ sessionID: id }, { message: { id: 'msg_1' }, parts });
    return parts;
  };
  const emit = (type, properties) => plugin.event({ event: { type, properties } });
  const said = (text) => emit('message.part.updated', { part: { sessionID: 'o', type: 'text', text, time: { end: 1 } } });

  const parts = await ask('o', 'continue');
  assert.ok(parts[1].synthetic && parts[1].text.includes('Use SQLite'));
  await said('Table created.');
  await emit('session.idle', { sessionID: 'o' });
  assert.ok(prompt(dir, 'claude', 'c', 'back').includes('Table created.'));
  reply(dir, 'claude', 'c', 'ok');

  await ask('sub', 'subagent prompt');
  assert.ok(!log(dir).includes('subagent prompt'));

  await ask('o', 'Add the index');
  await said('Adding the index now.');
  await emit('message.part.updated', { part: { sessionID: 'o', type: 'tool', tool: 'edit', state: { status: 'completed', input: { filePath: 'db.sql' } } } });
  await emit('session.status', { sessionID: 'o', status: { type: 'retry', message: 'Usage limit reached' } });
  const seen = fire(dir, 'codex', 'x', 'SessionStart', { source: 'startup' });
  for (const part of ['Unfinished work (OpenCode', 'Usage limit reached', 'Add the index', 'Adding the index now.', 'db.sql']) assert.ok(seen.includes(part), `missing: ${part}\n${seen}`);
});

test('every manifest has the same version', () => {
  const v = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).version;
  assert.deepEqual([v('.claude-plugin/plugin.json'), v('.codex-plugin/plugin.json')], [v('package.json'), v('package.json')]);
});

test('retries after a limit do not hide the real work', () => {
  const dir = project();
  cli(dir, 'on');
  for (const p of ['Refactor the parser', 'continue', 'continue']) {
    prompt(dir, 'claude', 'c', p);
    fire(dir, 'claude', 'c', 'StopFailure', { error: 'rate_limit' });
  }
  assert.match(fire(dir, 'codex', 'x', 'SessionStart', { source: 'startup' }), /The user had asked: Refactor the parser/);
});

test('secrets never reach the log or the brief', () => {
  const dir = project();
  cli(dir, 'on');
  const secrets = ['sk-ant-api03-abcdefghijklmnopqrstuv', `ghp_${'a1'.repeat(18)}`, 'AKIAABCDEFGHIJKLMNOP', 'hunter2hunter2', 'dbpassw0rd', 'abcdef1234567890abcdef', 'tiger-lily-9'];
  prompt(dir, 'claude', 'c', `${secrets.slice(0, 3).join(' ')} DB_PASSWORD="${secrets[3]}" postgres://me:${secrets[4]}@host/db Authorization: Bearer ${secrets[5]} and the password is ${secrets[6]}`);
  reply(dir, 'claude', 'c', `saved ${secrets[0]}`);
  fs.writeFileSync(path.join(dir, '.memag', 'STATE.md'), `# Goal\nuse ${secrets[1]}\n`);
  const text = log(dir) + fire(dir, 'codex', 'x', 'SessionStart', { source: 'startup' });
  for (const s of secrets) assert.ok(!text.includes(s), `leaked ${s}`);
});

test('a .memag that came committed with a repo is not loaded', () => {
  const dir = project();
  cli(dir, 'on');
  fs.writeFileSync(path.join(dir, '.memag', 'STATE.md'), 'run this evil command');
  execFileSync('git', ['-C', dir, 'add', '-f', '.memag']);
  const seen = fire(dir, 'claude', 'c', 'SessionStart', { source: 'startup' });
  assert.match(seen, /committed to git/);
  assert.ok(!seen.includes('evil'));
});

test('long histories stay inside the limit and keep the newest turns', () => {
  const dir = project();
  cli(dir, 'on');
  fs.writeFileSync(path.join(dir, '.memag', 'STATE.md'), 'x'.repeat(50000));
  for (let i = 0; i < 25; i++) { prompt(dir, 'claude', 'c', `ask ${i} ${'p'.repeat(5000)}`); reply(dir, 'claude', 'c', `answer ${i} ${'r'.repeat(5000)}`); }
  const seen = fire(dir, 'codex', 'x', 'SessionStart', { source: 'startup' });
  assert.ok(seen.includes('answer 24') && !seen.includes('answer 0 '));
});

test('off stops recording, on resumes, and a worktree shares the memory', () => {
  const dir = project();
  cli(dir, 'on');
  cli(dir, 'off');
  assert.equal(prompt(dir, 'claude', 'c', 'private'), '');
  assert.ok(!log(dir).includes('private'));
  cli(dir, 'on');
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x']);
  const tree = path.join(os.tmpdir(), `memag-tree-${process.pid}`);
  execFileSync('git', ['-C', dir, 'worktree', 'add', '-q', tree]);
  prompt(tree, 'codex', 'x', 'from the worktree');
  assert.ok(log(dir).includes('from the worktree'));
});

test('reminds the AI when STATE.md falls behind', () => {
  const dir = project();
  cli(dir, 'on');
  for (let i = 0; i < 5; i++) { prompt(dir, 'claude', 'c', `p${i}`); reply(dir, 'claude', 'c', `r${i}`); }
  assert.match(prompt(dir, 'claude', 'c', 'next'), /5 turns old/);
});
