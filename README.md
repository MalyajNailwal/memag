# memag

[![test](https://github.com/MalyajNailwal/memag/actions/workflows/test.yml/badge.svg)](https://github.com/MalyajNailwal/memag/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Hit your Claude Code limit? Open Codex or OpenCode in the same folder and keep working.**

memag is a plugin that gives your AI coding tools one shared memory per project, so you never have to explain the same project twice.

## The problem

You work with Claude Code for hours and hit the usage limit. You open Codex, and it knows nothing: not the goal, not what you decided, not the change that was half done. When the limit resets and you go back, Claude does not know what Codex did either.

## What memag does

- **Saves as you go.** Prompts and replies are recorded every turn, so nothing depends on a summary at the end.
- **Handles being cut off mid-task.** The next tool sees what you asked for, the last steps taken, why the work stopped, and which files are uncommitted.
- **Works in every direction.** Return to a conversation you left open, and your next message brings it up to date with what the other tools did.
- **Keeps the important part short.** The AI maintains one page: the goal, the decisions and their reasons, what is done, and what is next.

This is what Codex reads after Claude Code hits its limit:

```
## Unfinished work (Claude Code, 4 min ago)
The last turn stopped: You've hit your session limit · resets 2:40pm
The user had asked: Now build the login page
Its last steps:
- said: Form is ready, next is validation.
- ran Edit: src/login.ts
```

## Install

Requires [Node.js](https://nodejs.org) 18 or newer. Install memag in each tool you use.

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

Then open Codex, type `/hooks`, and trust the memag hooks. Codex does not run a plugin's hooks until you do, and it asks again after an update.

**OpenCode**

```
opencode plugin -g "memag@git+https://github.com/MalyajNailwal/memag.git"
```

Restart any session that was already open.

## Use

Run recall **once per project**, in any one of the tools:

| Claude Code | Codex | OpenCode |
|---|---|---|
| `/memag:recall` | `$memag:recall` | `/recall` |

After that, every tool loads and saves the memory on its own. When you switch, open the other tool in the same folder and say "continue".

Add one of these words after the command when you need it:

| Word | What it does |
|---|---|
| `status` | Shows whether memag is on, and when each tool was last recorded |
| `show` | Prints what the next tool will read |
| `off` | Stops recording in this project; nothing is deleted |
| `agents` | Adds a short section to `AGENTS.md`, for tools without a memag plugin |

## Supported tools

| Tool | Loads the memory | Records every turn |
|---|---|---|
| Claude Code | Yes | Yes |
| Codex | Yes | Yes |
| OpenCode | Yes | Yes |
| Other tools that read `AGENTS.md` | Yes, after `recall agents` | No, they only update the summary page |
| Web chats | Paste `.memag/STATE.md` yourself | No |

## Privacy

Everything is stored in a `.memag/` folder inside your project:

| File | What it holds |
|---|---|
| `STATE.md` | Goal, decisions, done, next. Plain text that you can edit. |
| `log.jsonl` | Your prompts, the replies, and short notes on the steps taken |

- There is no server, no account and no extra AI call. The notes go only to the AI tool you are using, as part of its context.
- The folder keeps itself out of git.
- Nothing is recorded in a project until you run recall there.
- Common key and password formats are removed before saving. This is a safety net, not a guarantee, so avoid pasting secrets into a chat.

## Limits

- You open the other tool yourself. memag carries the context; it does not switch apps.
- The next tool gets a short brief, not the whole conversation. Older turns stay in the log, where it can look them up.
- Use one tool at a time. memag does not stop two tools from editing the same file.
- Used with Claude Code 2.1, Codex 0.170 and OpenCode 1.18 on macOS. On Linux and Windows only the automated tests have been run.

## Development

```
node --test
```

memag has no dependencies. The logic is in [`hooks/memag.js`](hooks/memag.js), and [`opencode/memag.mjs`](opencode/memag.mjs) connects it to OpenCode.

## License

[MIT](LICENSE)
