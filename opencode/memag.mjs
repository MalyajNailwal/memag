// memag for OpenCode. Turns OpenCode's events into the same hook calls Claude Code and Codex make.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import memag from '../hooks/memag.js';

const skills = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills');

export const Memag = async ({ client, directory }) => {
  const live = new Map(); // running turns: session id -> { text, failed }
  const hook = (session_id, hook_event_name, extra) =>
    memag.runHook('opencode', { session_id, hook_event_name, cwd: directory, ...extra });

  return {
    config: async (config) => {
      config.skills ??= {};
      (config.skills.paths ??= []).push(skills);
    },

    'chat.message': async ({ sessionID }, { message, parts }) => {
      const typed = parts.filter((p) => p.type === 'text' && !p.synthetic);
      if (!typed.length) return;
      const session = await client.session.get({ path: { id: sessionID } }).catch(() => null);
      if (session?.data?.parentID) return; // a subagent, not the user
      live.set(sessionID, { text: '', failed: false });
      const news = hook(sessionID, 'UserPromptSubmit', { prompt: typed.map((p) => p.text).join('\n') });
      if (!news) return;
      // OpenCode orders parts by id, so extending the prompt's id puts this right after it.
      parts.push({ id: `${typed.at(-1).id}memag`, sessionID, messageID: message.id, type: 'text', text: news, synthetic: true });
    },

    event: async ({ event }) => {
      const { type, properties = {} } = event;
      const part = properties.part;
      const id = properties.sessionID ?? part?.sessionID;
      const turn = live.get(id);
      if (!turn) return;
      const fail = (reason) => {
        if (!turn.failed) hook(id, 'StopFailure', { error: reason });
        turn.failed = true;
      };

      if (type === 'message.part.updated' && part.type === 'text' && part.time?.end && part.text.trim()) {
        turn.text = part.text;
        turn.failed = false;
        hook(id, 'Step', { text: `said: ${part.text}` });
      }
      if (type === 'message.part.updated' && part.type === 'tool' && part.state.status === 'completed') {
        const input = part.state.input ?? {};
        hook(id, 'Step', { text: `ran ${part.tool}: ${input.filePath ?? input.command ?? JSON.stringify(input)}` });
      }
      if (type === 'session.status' && properties.status.type === 'retry') fail(properties.status.message);
      if (type === 'session.error') fail(properties.error?.data?.message || properties.error?.name || 'error');
      if (type === 'session.idle') {
        live.delete(id);
        if (!turn.failed) hook(id, 'Stop', { last_assistant_message: turn.text });
      }
    },
  };
};
