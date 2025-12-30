const STORAGE_KEY = "markdownBookmarks";

async function getMarkdown() {
  const data = await chrome.storage.sync.get(STORAGE_KEY);
  return data[STORAGE_KEY] || "# 我的书签\n";
}

async function setMarkdown(markdown) {
  await chrome.storage.sync.set({ [STORAGE_KEY]: markdown });
}

function formatMarkdownLink(title, url) {
  const safeTitle = title ? title.replace(/\n/g, " ").trim() : url;
  return `- [${safeTitle}](${url})`;
}

async function appendMarkdownLink(title, url) {
  const markdown = await getMarkdown();
  const line = formatMarkdownLink(title, url);
  const updated = markdown.trimEnd() + "\n" + line + "\n";
  await setMarkdown(updated);
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "add-current-page") {
    return;
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) {
    return;
  }
  await appendMarkdownLink(tab.title || "未命名页面", tab.url);
});
