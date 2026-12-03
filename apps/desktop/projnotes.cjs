// Project notes: after every run in a project, a cheap model folds what happened into one short,
// always-current note (stack, structure, decisions, conventions, state, open tasks). Every later run
// starts with it, so agents stop forgetting what they did last time.
const { quickText } = require("./agents/adapters.cjs");

const PROMPT = (prev, ask, actions, reply) => `You maintain the working notes for a software project. Update them with what just happened.

Current notes:
"""
${prev || "(none yet)"}
"""

The user asked: ${ask.slice(0, 1500)}
The agent did: ${actions.slice(0, 2500) || "(no tool use)"}
The agent replied: ${reply.slice(0, 2500)}

Write the updated notes as terse Markdown bullets under these headings, keeping only what will matter next time: ## Stack and structure, ## Decisions and conventions, ## Current state, ## Open tasks, ## Gotchas (commands or tools that failed and what works instead). Keep facts exact (paths, names, commands, ports). Drop anything stale or superseded. Leave out any heading with nothing under it; never write placeholders such as "(no changes)", "None" or "None yet". Under 220 words. Output only the notes.`;

const busy = new Set();
async function update(memory, project, run) {
  if (!project || busy.has(project)) return;
  if (!run.ask?.trim() || (!run.actions.length && run.reply.length < 80)) return; // small talk isn't worth a note
  busy.add(project);
  try {
    const prev = memory.all().find((m) => m.project === project && m.source === "project-notes");
    const out = await quickText(PROMPT(prev?.text ?? "", run.ask, run.actions.slice(-40).join("\n"), run.reply), {}, 90000);
    const text = out.replace(/^```(?:markdown)?\s*|\s*```$/g, "").trim();
    if (text.length < 40) return;
    if (prev) memory.update(prev.id, text);
    else memory.add({ text, scope: "project", project, source: "project-notes" });
  } catch { /* best effort */ } finally { busy.delete(project); }
}
module.exports = { update };
