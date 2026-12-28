# memag

[![test](https://github.com/MalyajNailwal/memag/actions/workflows/test.yml/badge.svg)](https://github.com/MalyajNailwal/memag/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Switch between Claude Code, Codex and OpenCode whenever you like. Each one knows what the others did.**

memag is a plugin that gives your AI coding tools one shared memory per project, so you never have to explain the same project twice.

## The problem

Every AI coding tool starts from zero. You plan a feature in Claude Code, open Codex for a second opinion, and explain the project again. You come back the next day, start a new chat, and explain it again. You hit a usage limit halfway through a change, and the next tool has no idea what was half done.

## What memag does

- **Saves as you go.** Prompts and replies are recorded every turn, so you can switch at any moment without preparing anything.
- **Handles being cut off mid-task.** The next tool sees what you asked for, the last steps taken, why the work stopped, and which files are uncommitted.
- **Works in every direction.** Return to a conversation you left open, and your next message brings it up to date with what the other tools did.
- **Knows when another tool is still working.** Open a second tool while the first is busy, and it is told what is in progress and to leave that work alone.
- **Keeps the important part short.** The AI maintains one page: the goal, the decisions and their reasons, what is done, and what is next.

## When it helps

| You... | The next conversation knows |
|---|---|
| switch tools because another one suits the task | the goal, the decisions and the recent turns |
| start a new chat in the same tool, today or next week | the same |
| go back to a chat you left open | only what changed since you left |
| run two tools side by side | what the other one is doing, and its results |
| hit a usage limit, crash, or close the window mid-task | what was asked, the last steps, and why it stopped |

For example, this is part of what Codex reads when Claude Code stopped halfway:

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

After that, every tool loads and saves the memory on its own. Open any tool in the same folder and carry on, or ask for something new.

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
- Two tools can work side by side, but memag only informs them. It does not lock files, so give them separate tasks.
- Used with Claude Code 2.1, Codex 0.170 and OpenCode 1.18 on macOS. On Linux and Windows only the automated tests have been run.

## Development

```
node --test
```

memag has no dependencies. The logic is in [`hooks/memag.js`](hooks/memag.js), and [`opencode/memag.mjs`](opencode/memag.mjs) connects it to OpenCode.

## License

[MIT](LICENSE)
