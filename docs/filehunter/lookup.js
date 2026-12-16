import { run, tools } from "./filehunter.mjs";

const field = id => document.getElementById(id);
const examples = {
  github: ["BurntSushi/ripgrep", "zip", "windows x86_64"],
  pypi: ["httpx", "whl", ""],
  huggingface: ["google-bert/bert-base-uncased", "safetensors", ""],
};
const form = field("lookup");
const status = field("status");
const results = field("results");
field("source").onchange = () => {
  [field("project").value, field("ext").value, field("terms").value] = examples[field("source").value];
  results.replaceChildren();
  status.textContent = "Edit the example or look up this project.";
};
form.onsubmit = async event => {
  event.preventDefault();
  const args = { source: field("source").value, project: field("project").value.trim(), limit: 50 };
  if (field("ext").value.trim()) args.extension = field("ext").value.trim();
  if (field("terms").value.trim()) args.contains = field("terms").value.trim();
  results.replaceChildren();
  status.textContent = "Checking registry metadata…";
  for (const control of form.elements) control.disabled = true;
  try {
    const data = await run("file_manifest", args);
    status.textContent = data.total
      ? "Revision " + data.revision + " · " + data.items.length + " of " + data.total + " matching files"
      : "No matches for this revision. Try removing a filter.";
    for (const item of data.items) {
      const row = document.createElement("article");
      const link = document.createElement("a");
      link.textContent = item.filename;
      link.href = item.url;
      link.rel = "noreferrer";
      const details = document.createElement("small");
      details.textContent = (item.bytes == null ? "Unknown size" : item.bytes.toLocaleString() + " bytes") +
        " · " + (item.sha256 ? "SHA-256 " + item.sha256 : "No published SHA-256");
      row.append(link, details);
      results.append(row);
    }
  } catch (error) {
    status.textContent = error instanceof TypeError ? "Registry unreachable. Check your connection or try the local MCP server." : error.message;
  } finally {
    for (const control of form.elements) control.disabled = false;
  }
};
const context = navigator.modelContext?.registerTool ? navigator.modelContext : document.modelContext;
if (typeof context?.registerTool === "function") {
  for (const { name, description, inputSchema } of tools) {
    try { Promise.resolve(context.registerTool({
      name, description, inputSchema,
      execute: async args => ({ content: [{ type: "text", text: JSON.stringify(await run(name, args)) }] }),
    })).catch(() => console.warn("Unable to register", name));
    } catch { console.warn("Unable to register", name); }
  }
}
