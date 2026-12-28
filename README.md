# memag

**Your Claude Code limit runs out. Open Codex in the same folder and keep working.**

memag is a plugin for Claude Code and Codex. It gives both tools one memory per project, so you never explain the same project twice.

## The problem

You work with Claude Code for hours, then hit the usage limit. You open Codex, and it knows nothing: not the goal, not what you decided, not the change that was half done. When the limit resets and you go back, Claude does not know what Codex did either.

## What memag does

- **Saves as you go.** Every prompt and final reply is recorded, so nothing depends on a summary at the end.
- **Handles being cut off mid-task.** The next tool sees what you had asked for, the last steps that were taken, and which files are uncommitted.
- **Works both ways.** Go back to the Claude Code conversation you left open, and your next message brings it up to date with what Codex did.
- **Keeps the important part short.** The AI maintains one page with the goal, decisions and their reasons, what is done, and what is next.

What Codex sees after Claude Code hits its limit:

```
## Unfinished work (Claude Code, 4 min ago)
The last turn stopped: You've hit your session limit · resets 2:40pm
The user had asked: Now build the login page
Its last steps:
- said: Form is ready, next is validation.
- ran Edit: src/login.ts
```

## Install

You need Node.js 18 or newer.

**Claude Code**

```
/plugin marketplace add MalyajNailwal/memag
/plugin install memag@memag
```

**Codex**

```
codex plugin marketplace add MalyajNailwal/memag
codex plugin add memag@memag
```

Then open Codex, type `/hooks`, and trust the memag hooks. Codex does not run a plugin's hooks until you do. Restart any session that was already open.

## Use

Run recall **once per project**, in either tool:

| Claude Code | Codex |
|---|---|
| `/memag:recall` | `$memag:recall` |

That is all. From then on, both tools load and save the memory on their own. Add `status`, `show` or `off` after the command to check it, read it, or stop it.

Using another AI? Ask it to read `.memag/STATE.md`, or paste that file into a web chat.

## Where your data goes

Everything stays in a `.memag/` folder inside your project:

| File | What it holds |
|---|---|
| `STATE.md` | Goal, decisions, done, next. Plain text, edit it if you like. |
| `log.jsonl` | Your prompts and the AI's replies. |

- No server, no account, no extra AI calls. The notes are given to the AI tool you are using, as part of its context.
- The folder keeps itself out of git.
- Nothing is recorded in a project until you run recall there.
- Common key and password formats are removed before saving. This is a safety net, not a guarantee, so do not paste secrets into a chat.

## Limits

- You open the other tool yourself. memag carries the context, it does not switch apps.
- The next tool gets a short brief, not the whole conversation. Older turns stay in the log, where it can look them up.
- Work with one tool at a time. memag does not stop two tools from editing the same file.
- Tested on macOS with Claude Code 2.1 and Codex 0.170.

## Development

```
node --test
```

The whole plugin is one file with no dependencies: [`hooks/memag.js`](hooks/memag.js).

## License

MIT
