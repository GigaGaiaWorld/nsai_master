const STORAGE_KEY = "markdownBookmarks";

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function createBookmarkLink(title, url) {
  const link = document.createElement("a");
  link.className = "bookmark-link";
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";

  const icon = document.createElement("img");
  const domain = (() => {
    try {
      return new URL(url).hostname;
    } catch (error) {
      return url;
    }
  })();
  icon.src = `https://www.google.com/s2/favicons?domain=${domain}`;
  icon.alt = "";

  const text = document.createElement("span");
  text.textContent = title || url;

  link.append(icon, text);
  return link;
}

function renderMarkdown(markdown) {
  const content = document.getElementById("content");
  const toc = document.getElementById("toc");
  content.innerHTML = "";
  toc.innerHTML = "";

  const lines = markdown.split(/\r?\n/);
  let listContainer = null;

  const flushList = () => {
    if (listContainer) {
      content.appendChild(listContainer);
      listContainer = null;
    }
  };

  lines.forEach((line) => {
    if (!line.trim()) {
      flushList();
      return;
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      flushList();
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const heading = document.createElement(`h${level}`);
      heading.id = `heading-${toc.children.length}`;
      heading.textContent = headingText;
      content.appendChild(heading);

      const tocLink = document.createElement("a");
      tocLink.href = `#${heading.id}`;
      tocLink.textContent = headingText;
      toc.appendChild(tocLink);
      return;
    }

    const listMatch = line.match(/^[-*]\s+(.*)$/);
    if (listMatch) {
      if (!listContainer) {
        listContainer = document.createElement("div");
        listContainer.className = "bookmark-list";
      }
      const itemContent = listMatch[1];
      const linkMatch = itemContent.match(/\[(.*)\]\((.*)\)/);
      if (linkMatch) {
        listContainer.appendChild(createBookmarkLink(linkMatch[1], linkMatch[2]));
      } else {
        const p = document.createElement("p");
        p.innerHTML = escapeHtml(itemContent);
        listContainer.appendChild(p);
      }
      return;
    }

    flushList();
    const paragraph = document.createElement("p");
    const linkRegex = /\[(.+?)\]\((.+?)\)/g;
    let lastIndex = 0;
    let match;
    while ((match = linkRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        paragraph.appendChild(document.createTextNode(line.slice(lastIndex, match.index)));
      }
      paragraph.appendChild(createBookmarkLink(match[1], match[2]));
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < line.length) {
      paragraph.appendChild(document.createTextNode(line.slice(lastIndex)));
    }
    content.appendChild(paragraph);
  });

  flushList();
}

async function loadMarkdown() {
  const data = await chrome.storage.sync.get(STORAGE_KEY);
  const markdown = data[STORAGE_KEY] || "# 我的书签\n";
  renderMarkdown(markdown);
}

loadMarkdown();
