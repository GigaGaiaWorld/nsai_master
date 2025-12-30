const STORAGE_KEY = "markdownBookmarks";
const SETTINGS_KEY = "aiSettings";

const markdownField = document.getElementById("markdown");
const addCurrentButton = document.getElementById("add-current");
const addCustomButton = document.getElementById("add-custom");
const saveMarkdownButton = document.getElementById("save-markdown");
const customTitleInput = document.getElementById("custom-title");
const customUrlInput = document.getElementById("custom-url");
const folderSelect = document.getElementById("folder-select");
const themeInput = document.getElementById("theme-input");
const apiEndpointInput = document.getElementById("api-endpoint");
const apiKeyInput = document.getElementById("api-key");
const modelInput = document.getElementById("model");
const generateButton = document.getElementById("generate-ai");
const aiStatus = document.getElementById("ai-status");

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
  markdownField.value = updated;
}

async function loadMarkdown() {
  markdownField.value = await getMarkdown();
}

async function saveMarkdown() {
  await setMarkdown(markdownField.value);
}

async function addCurrentPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) {
    return;
  }
  await appendMarkdownLink(tab.title || "未命名页面", tab.url);
}

async function addCustomPage() {
  const url = customUrlInput.value.trim();
  if (!url) {
    return;
  }
  const title = customTitleInput.value.trim() || url;
  await appendMarkdownLink(title, url);
  customTitleInput.value = "";
  customUrlInput.value = "";
}

function walkBookmarks(nodes, results = []) {
  for (const node of nodes) {
    if (node.url) {
      results.push({ title: node.title, url: node.url });
    }
    if (node.children) {
      walkBookmarks(node.children, results);
    }
  }
  return results;
}

async function loadFolders() {
  const tree = await chrome.bookmarks.getTree();
  folderSelect.innerHTML = "";
  function addOptions(nodes, prefix = "") {
    for (const node of nodes) {
      if (!node.url) {
        const option = document.createElement("option");
        option.value = node.id;
        option.textContent = `${prefix}${node.title || "书签栏"}`;
        folderSelect.appendChild(option);
        if (node.children) {
          addOptions(node.children, `${prefix}— `);
        }
      }
    }
  }
  addOptions(tree);
}

async function getSettings() {
  const data = await chrome.storage.sync.get(SETTINGS_KEY);
  return data[SETTINGS_KEY] || {};
}

async function saveSettings(settings) {
  await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
}

function setStatus(message, type = "") {
  aiStatus.textContent = message;
  aiStatus.dataset.type = type;
}

async function generateAiSummary() {
  setStatus("正在整理书签...", "loading");
  const folderId = folderSelect.value;
  const theme = themeInput.value.trim();
  const settings = {
    apiEndpoint: apiEndpointInput.value.trim() || "https://api.openai.com/v1/chat/completions",
    apiKey: apiKeyInput.value.trim(),
    model: modelInput.value.trim() || "gpt-4o-mini",
  };

  if (!settings.apiKey) {
    setStatus("请先输入 API Key。", "error");
    return;
  }

  await saveSettings(settings);

  const folderNodes = await chrome.bookmarks.getSubTree(folderId);
  const bookmarks = walkBookmarks(folderNodes);

  if (!bookmarks.length) {
    setStatus("选中文件夹没有书签。", "error");
    return;
  }

  const bookmarkMarkdown = bookmarks
    .map((item) => `- [${item.title}](${item.url})`)
    .join("\n");

  const prompt = `你是一位整理员，请根据以下书签生成一段约200字的短篇报告。\n\n要求：\n1. 报告为中文短文，可有标题。\n2. 将书签链接视为名词直接嵌入正文，使用 Markdown 链接格式。\n3. 书签链接保持 Chrome 风格视觉（仅书签部分保持链接样式，其他内容为普通 Markdown）。\n4. 若提供主题或描述，请围绕主题组织内容。\n\n主题或描述：${theme || "无"}\n\n书签列表：\n${bookmarkMarkdown}`;

  try {
    const response = await fetch(settings.apiEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: settings.model,
        messages: [
          { role: "system", content: "你是擅长整理书签的助手。" },
          { role: "user", content: prompt },
        ],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim();

    if (!content) {
      throw new Error("未返回内容");
    }

    const markdown = await getMarkdown();
    const updated = `${markdown.trimEnd()}\n\n${content}\n`;
    await setMarkdown(updated);
    markdownField.value = updated;
    setStatus("整理完成，已插入到 Markdown。", "success");
  } catch (error) {
    setStatus(`整理失败：${error.message}`, "error");
  }
}

async function loadSettings() {
  const settings = await getSettings();
  apiEndpointInput.value = settings.apiEndpoint || "";
  apiKeyInput.value = settings.apiKey || "";
  modelInput.value = settings.model || "";
}

addCurrentButton.addEventListener("click", addCurrentPage);
addCustomButton.addEventListener("click", addCustomPage);
saveMarkdownButton.addEventListener("click", saveMarkdown);
generateButton.addEventListener("click", generateAiSummary);

loadMarkdown();
loadFolders();
loadSettings();
