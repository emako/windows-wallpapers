const ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.1v7.1M5.1 6.8 8 9.8l2.9-3M3.2 13.2h9.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const search = document.getElementById("search");
const nav = document.getElementById("nav");
const hero = document.getElementById("hero");
const stage = document.getElementById("stage");
const boot = document.getElementById("boot");
const lightbox = document.getElementById("lightbox");
const lightImg = document.getElementById("light-img");
const lightTitle = document.getElementById("light-title");
const lightKicker = document.getElementById("light-kicker");
const lightMeta = document.getElementById("light-meta");
const lightDownload = document.getElementById("light-download");
const lightOpen = document.getElementById("light-open");
const lightClose = document.getElementById("light-close");

const state = {
  manifest: null,
  items: [],
  visible: [],
  index: 0,
  query: "",
};

let heroKey = "";
let lastFocus = null;

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

function rawUrl(path) {
  const { repo, branch } = state.manifest;
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `https://raw.githubusercontent.com/${repo}/${branch}/${encoded}`;
}

function collectionIdFromHash() {
  const hash = decodeURIComponent(location.hash.replace(/^#/, ""));
  if (!hash || hash === "all") return "";
  return state.manifest.collections.some((collection) => collection.id === hash) ? hash : "";
}

function activeCollection() {
  const id = collectionIdFromHash();
  return state.manifest.collections.find((collection) => collection.id === id) || null;
}

function setBtn(anchor, text, extra) {
  anchor.innerHTML = `${ICON}<span>${esc(text)}</span>${extra || ""}`;
}

function filteredItems() {
  const id = collectionIdFromHash();
  const query = state.query.trim().toLowerCase();
  return state.items.filter((item) => {
    if (id && item.collectionId !== id) return false;
    if (!query) return true;
    const hay = `${item.title} ${item.file} ${item.collectionTitle} ${item.groupTitle} ${item.path}`.toLowerCase();
    return hay.includes(query);
  });
}

function renderNav() {
  const all = state.manifest.count;
  const links = [`<a href="#all" data-id="">All <span class="count">${all}</span></a>`];
  for (const collection of state.manifest.collections) {
    const count = collection.groups.reduce((sum, group) => sum + group.items.length, 0);
    links.push(`<a href="#${collection.id}" data-id="${collection.id}">${esc(collection.title)} <span class="count">${count}</span></a>`);
  }
  nav.innerHTML = links.join("");
  updateNavCurrent();
}

function updateNavCurrent() {
  const id = collectionIdFromHash();
  for (const link of nav.querySelectorAll("a")) {
    const on = (link.dataset.id || "") === id;
    if (on) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const collection = activeCollection();
  document.title = collection ? `${collection.title} · Windows Wallpapers` : "Windows Wallpapers";
  search.placeholder = collection ? `Search ${collection.title}` : "Search wallpapers";
}

function renderHero(items) {
  const collection = activeCollection();
  const query = state.query.trim();
  const key = `${collection ? collection.id : "all"}|${query}|${query ? items.length : 0}`;
  if (key === heroKey) return;
  heroKey = key;

  if (query) {
    const noun = items.length === 1 ? "wallpaper" : "wallpapers";
    const scope = collection ? ` in ${collection.title}` : "";
    hero.className = "";
    hero.innerHTML = `<header class="plain-head"><p class="kicker">Search</p><h1>${items.length} ${noun}</h1><p>Matching “${esc(query)}”${esc(scope)}.</p></header>`;
    return;
  }

  hero.className = "hero";
  if (collection) {
    const count = items.length;
    const featured = items[0];
    hero.innerHTML = `
      <img src="${esc(featured.preview)}" alt="">
      <div class="shade"></div>
      <div class="hero-copy">
        <p class="kicker">${count} wallpaper${count === 1 ? "" : "s"}</p>
        <h1>${esc(collection.title)}</h1>
        ${collection.blurb ? `<p class="lede">${esc(collection.blurb)}</p>` : ""}
      </div>`;
    return;
  }

  const featured = state.items.find((item) => item.path === state.manifest.featured) || state.items[0];
  const total = formatBytes(state.manifest.bytes);
  hero.innerHTML = `
    <img src="${esc(featured.preview)}" alt="">
    <div class="shade"></div>
    <div class="hero-copy">
      <p class="kicker">Desktop archive</p>
      <h1>Windows <em>wallpapers</em>, ready to download.</h1>
      <p class="lede">Backgrounds from Windows XP through Windows 11, plus Surface, Insider, and theme packs. Browse a preview here, then save the original file.</p>
      <p class="stats">${state.manifest.count} wallpapers<span>·</span>${state.manifest.collections.length} collections<span>·</span>${esc(total)} of originals</p>
    </div>
    <p class="hero-caption">${esc(featured.title)} · ${esc(featured.collectionTitle)}</p>`;
}

function cardHtml(item) {
  const meta = `${item.width} × ${item.height} · ${formatBytes(item.bytes)}`;
  return `<article class="card">
    <button class="frame" type="button" data-open="${esc(item.path)}">
      <img src="${esc(item.preview)}" alt="${esc(item.title)}" width="${item.width}" height="${item.height}" loading="lazy" decoding="async">
    </button>
    <div class="card-row">
      <div>
        <p class="title">${esc(item.title)}</p>
        <p class="meta">${esc(meta)}</p>
      </div>
      <a class="btn" data-download href="${esc(rawUrl(item.path))}" data-file="${esc(item.file)}" data-label="Download">${ICON}<span>Download</span><span class="sr-only"> ${esc(item.title)}</span></a>
    </div>
  </article>`;
}

function renderStage(items) {
  state.visible = items;
  if (!items.length) {
    stage.innerHTML = `<p class="empty">No wallpapers match that search.</p>`;
    return;
  }

  const collection = activeCollection();
  const query = state.query.trim();
  const sections = [];
  for (const item of items) {
    let section = sections[sections.length - 1];
    if (!section || section.id !== item.collectionId) {
      section = { id: item.collectionId, title: item.collectionTitle, groups: [] };
      sections.push(section);
    }
    let group = section.groups[section.groups.length - 1];
    if (!group || group.id !== item.groupId) {
      group = { id: item.groupId, title: item.groupTitle, items: [] };
      section.groups.push(group);
    }
    group.items.push(item);
  }

  const showHeadings = !collection || Boolean(query);
  const chips = collection && !query && sections[0] && sections[0].groups.length > 1
    ? `<div class="chips">${sections[0].groups.map((group) => {
        const label = group.title || collection.title;
        return `<a href="#${collection.id}" data-jump="${collection.id}-${group.id}">${esc(label)} <span class="count">${group.items.length}</span></a>`;
      }).join("")}</div>`
    : "";

  stage.innerHTML = chips + sections.map((section) => {
    const count = section.groups.reduce((sum, group) => sum + group.items.length, 0);
    const head = showHeadings
      ? `<header class="section-head"><h2><a href="#${section.id}">${esc(section.title)}</a></h2><p>${count}</p></header>`
      : "";
    const groups = section.groups.map((group) => {
      const label = group.title && (showHeadings || section.groups.length > 1)
        ? `<p class="group-label">${esc(group.title)}</p>`
        : "";
      return `<div class="group" id="${section.id}-${group.id}">${label}<div class="grid">${group.items.map(cardHtml).join("")}</div></div>`;
    }).join("");
    return `<section class="section" id="section-${section.id}">${head}${groups}</section>`;
  }).join("");
}

function render() {
  updateNavCurrent();
  const items = filteredItems();
  renderHero(items);
  renderStage(items);
}

function fillLightbox(item) {
  lightImg.src = item.preview;
  lightImg.alt = item.title;
  lightKicker.textContent = item.groupTitle ? `${item.collectionTitle} · ${item.groupTitle}` : item.collectionTitle;
  lightTitle.textContent = item.title;
  const rows = [
    ["Size", `${item.width} × ${item.height}`],
    ["File", formatBytes(item.bytes)],
    ["Name", item.file],
  ];
  lightMeta.innerHTML = rows.map(([term, detail]) => `<dt>${esc(term)}</dt><dd class="${term === "Name" ? "file" : ""}">${esc(detail)}</dd>`).join("");
  const href = rawUrl(item.path);
  lightDownload.href = href;
  lightDownload.dataset.file = item.file;
  lightDownload.dataset.busy = "0";
  lightDownload.dataset.label = `Download original · ${formatBytes(item.bytes)}`;
  setBtn(lightDownload, lightDownload.dataset.label);
  lightOpen.href = href;
}

function openAt(index) {
  if (!state.visible.length) return;
  const wasClosed = lightbox.hidden;
  state.index = (index + state.visible.length) % state.visible.length;
  fillLightbox(state.visible[state.index]);
  if (wasClosed) lastFocus = document.activeElement;
  lightbox.hidden = false;
  document.body.classList.add("lightbox-open");
  if (wasClosed) lightClose.focus();
}

function closeLightbox() {
  lightbox.hidden = true;
  document.body.classList.remove("lightbox-open");
  lightImg.removeAttribute("src");
  if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
}

async function saveOriginal(anchor) {
  if (anchor.dataset.busy === "1") return;
  const label = anchor.dataset.label || "Download";
  anchor.dataset.busy = "1";
  try {
    const response = await fetch(anchor.href);
    if (!response.ok) throw new Error(String(response.status));
    const total = Number(response.headers.get("content-length")) || 0;
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      setBtn(anchor, total ? `Downloading ${Math.round((received / total) * 100)}%` : "Downloading…");
    }
    const blob = new Blob(chunks);
    const url = URL.createObjectURL(blob);
    const temp = document.createElement("a");
    temp.href = url;
    temp.download = anchor.dataset.file || "wallpaper";
    document.body.appendChild(temp);
    temp.click();
    temp.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setBtn(anchor, "Saved");
    setTimeout(() => {
      anchor.dataset.busy = "0";
      setBtn(anchor, label, anchor === lightDownload ? "" : `<span class="sr-only"> ${esc(anchor.dataset.file || "")}</span>`);
    }, 900);
  } catch (error) {
    anchor.dataset.busy = "0";
    setBtn(anchor, "Download failed");
    setTimeout(() => setBtn(anchor, label), 1600);
  }
}

function flatten(manifest) {
  const items = [];
  for (const collection of manifest.collections) {
    for (const group of collection.groups) {
      for (const item of group.items) {
        items.push({
          ...item,
          collectionId: collection.id,
          collectionTitle: collection.title,
          blurb: collection.blurb,
          groupId: group.id,
          groupTitle: group.title,
        });
      }
    }
  }
  return items;
}

document.addEventListener("click", (event) => {
  const jump = event.target.closest("[data-jump]");
  if (jump) {
    event.preventDefault();
    const target = document.getElementById(jump.dataset.jump);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  const download = event.target.closest("[data-download]");
  if (download) {
    event.preventDefault();
    saveOriginal(download);
    return;
  }
  const opener = event.target.closest("[data-open]");
  if (opener) {
    const index = state.visible.findIndex((item) => item.path === opener.dataset.open);
    if (index >= 0) openAt(index);
  }
});

lightClose.addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox) closeLightbox();
});
document.getElementById("light-figure").addEventListener("click", (event) => {
  if (event.target.id === "light-figure") closeLightbox();
});
document.querySelectorAll("[data-step]").forEach((button) => {
  button.addEventListener("click", () => openAt(state.index + Number(button.dataset.step)));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== search && lightbox.hidden) {
    event.preventDefault();
    search.focus();
    return;
  }
  if (lightbox.hidden) return;
  if (event.key === "Escape") closeLightbox();
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    openAt(state.index - 1);
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    openAt(state.index + 1);
  }
});

search.addEventListener("input", () => {
  state.query = search.value;
  if (!lightbox.hidden) closeLightbox();
  render();
});

window.addEventListener("hashchange", () => {
  if (!state.manifest) return;
  if (!lightbox.hidden) closeLightbox();
  heroKey = "";
  render();
  window.scrollTo(0, 0);
});

fetch("manifest.json")
  .then((response) => {
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  })
  .then((manifest) => {
    state.manifest = manifest;
    state.items = flatten(manifest);
    boot.hidden = true;
    renderNav();
    render();
  })
  .catch(() => {
    boot.textContent = "The gallery data could not be loaded.";
  });
