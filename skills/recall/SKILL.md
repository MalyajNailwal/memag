---
name: recall
description: Turn on, or read, the project memory that Claude Code, Codex and OpenCode share. Use when the user types recall, asks to continue work that another AI tool started, asks where the work was left, or wants to turn the shared memory off or see its status.
---

# recall

The script is `hooks/memag.js` in this plugin, two folders above this skill's folder. Run it with node from the project folder, using its full path:

```
node "<this skill's folder>/../../hooks/memag.js" on
```

Use `on` unless the user asked for something else: `status`, `show` (print the memory), `off`, or `agents` (add a short section to this project's AGENTS.md, so AI tools without the memag plugin use the memory too). For those, run the command, report the result in a line or two, and stop.

After `on`:

1. Read what it printed. If it describes earlier work, that is where the project stands.
2. Bring `.memag/STATE.md` up to date with what this conversation knows and the file does not: Goal, Decisions with the reason for each, Done, and Next. The hooks record only what comes after now, so anything already said here is lost unless you write it down. Never invent an entry; leave a section empty if there is nothing for it. Never write a password, key or token.
3. Tell the user in one or two lines that the memory is on and what the next step is. They do not need to run recall in this project again, in any tool.
