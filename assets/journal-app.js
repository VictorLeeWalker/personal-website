

const SUPABASE_URL =
  "https://ggoqykgnbogzxuzcamle.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_9CrCUNwLRo71QnV8LXJRsA_9-CbRj4W";

const OWNER_ID =
  "f445e48d-4087-4042-ac55-1409dadf08d5";

const SITE_URL =
  "https://victorleewalker.github.io/kindness-and-gratitude/";

const PHOTO_BUCKET = "journal-photos";

const PHOTO_PREFIX =
  SUPABASE_URL + "/storage/v1/object/public/" +
  PHOTO_BUCKET + "/";

const RICH_PREFIX = "JOURNAL_HTML_V1:";

const TIME_ZONE = "America/New_York";

const db = window.supabase.createClient(
  SUPABASE_URL, SUPABASE_KEY
);

const $ = id => document.getElementById(id);

let isOwner = false;
let editingId = null;
let originalPublishAt = null;
let entries = [];
let selectedMonth = today().slice(0, 7);
let savedRange = null;
let uploading = false;
let saving = false;
let loadVersion = 0;

let recoveryMode =
  new URLSearchParams(location.hash.slice(1))
    .get("type") === "recovery" ||
  new URLSearchParams(location.search)
    .get("type") === "recovery";

let visitorId;
let likedEntries = [];

try {

  visitorId = localStorage.getItem("gratitudeVisitorId");

  if (!visitorId) {

    visitorId = crypto.randomUUID();

    localStorage.setItem("gratitudeVisitorId", visitorId);

  }

  likedEntries = JSON.parse(
    localStorage.getItem("gratitudeLiked") || "[]"
  );

  if (!Array.isArray(likedEntries)) likedEntries = [];

} catch {

  visitorId = visitorId || crypto.randomUUID();

  likedEntries = [];

}

function message(text) {

  $("message").textContent = text;

}

function editorMessage(text) {

  $("editorMessage").textContent = text;

}

function easternParts(date) {

  const parts = new Intl.DateTimeFormat("en-US", {

    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"

  }).formatToParts(date);

  return Object.fromEntries(

    parts.filter(p => p.type !== "literal")
         .map(p => [p.type, p.value])

  );

}

function today() {

  const p = easternParts(new Date());

  return `${p.year}-${p.month}-${p.day}`;

}

function easternDateTime(date) {

  const p = easternParts(date);

  return {
    date: `${p.year}-${p.month}-${p.day}`,
    time: `${p.hour}:${p.minute}`
  };

}

/*
  Determine the displayed journal date using
  the publication timestamp in Eastern Time.

  This corrects the displayed dates for existing
  entries as well as future and backdated entries.
*/

function publicationDate(entry) {

  const timestamp = Date.parse(entry.publish_at);

  return Number.isFinite(timestamp)
    ? easternDateTime(new Date(timestamp)).date
    : (entry.entry_date || "");

}

function easternToISO(date, time) {

  if (!date || !time) {

    throw new Error(
      "Please select a publication date and time."
    );

  }

  const target = `${date}T${time}`;

  const base = Date.parse(target + ":00Z");

  const matches = [];

  if (!Number.isFinite(base)) {

    throw new Error(
      "Please choose a valid publication time."
    );

  }

  for (const offset of [4, 5]) {

    const candidate = new Date(base + offset * 3600000);

    const p = easternDateTime(candidate);

    if (`${p.date}T${p.time}` === target) {

      matches.push(candidate);

    }

  }

  if (matches.length !== 1) {

    throw new Error(
      "Please choose another time because of the daylight saving time change."
    );

  }

  return matches[0].toISOString();

}

function formatDate(value) {

  if (!value) return "";

  return new Date(value + "T12:00:00")
    .toLocaleDateString("en-US", {

      month: "long",
      day: "numeric",
      year: "numeric"

    });

}

function formatMonth(value) {

  return new Date(value + "-01T12:00:00")
    .toLocaleDateString("en-US", {

      month: "long",
      year: "numeric"

    });

}

function formatPublication(value) {

  return new Date(value).toLocaleString("en-US", {

    timeZone: TIME_ZONE,
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short"

  });

}

function isScheduled(entry) {

  return Date.parse(entry.publish_at) > Date.now();

}

function safeLink(value) {

  try {

    const url = new URL(value);

    return ["https:", "http:"].includes(url.protocol)
      ? url.href : null;

  } catch {

    return null;

  }

}

function sanitizeHTML(html) {

  const template = document.createElement("template");

  template.innerHTML = html;

  const output = document.createElement("div");

  const allowed = new Set([

    "P", "DIV", "BR", "B", "STRONG", "I", "EM",
    "U", "UL", "OL", "LI", "BLOCKQUOTE", "A",
    "IMG", "FIGURE", "FIGCAPTION", "H2", "H3",
    "H4", "SPAN"

  ]);

  const blocked = new Set([

    "SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED",
    "SVG", "MATH", "TEMPLATE", "FORM", "INPUT",
    "BUTTON", "LINK", "META"

  ]);

  function clean(node, parent) {

    if (node.nodeType === Node.TEXT_NODE) {

      parent.appendChild(
        document.createTextNode(node.textContent)
      );

      return;

    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const tag = node.tagName;

    if (blocked.has(tag)) return;

    if (!allowed.has(tag)) {

      Array.from(node.childNodes)
        .forEach(child => clean(child, parent));

      return;

    }

    const element = document.createElement(
      tag.toLowerCase()
    );

    if (tag === "A") {

      const href = safeLink(node.getAttribute("href"));

      if (href) {

        element.href = href;
        element.target = "_blank";
        element.rel = "noopener noreferrer";

      }

    }

    if (tag === "IMG") {

      const src = node.getAttribute("src") || "";

      if (!src.startsWith(PHOTO_PREFIX)) return;

      element.src = src;
      element.alt = node.getAttribute("alt") || "";
      element.loading = "lazy";

    }

    if (tag === "SPAN") {

      const weight = node.style.fontWeight;

      const italic = node.style.fontStyle;

      const decoration = node.style.textDecoration;

      if (weight === "bold" || Number(weight) >= 600) {

        element.style.fontWeight = "bold";

      }

      if (italic === "italic") {

        element.style.fontStyle = "italic";

      }

      if (decoration.includes("underline")) {

        element.style.textDecoration = "underline";

      }

    }

    Array.from(node.childNodes)
      .forEach(child => clean(child, element));

    parent.appendChild(element);

  }

  Array.from(template.content.childNodes)
    .forEach(node => clean(node, output));

  return output.innerHTML;

}

function escapeHTML(value) {

  const div = document.createElement("div");

  div.textContent = value || "";

  return div.innerHTML;

}

function bodyHTML(value) {

  const body = value || "";

  if (body.startsWith(RICH_PREFIX)) {

    return sanitizeHTML(
      body.slice(RICH_PREFIX.length)
    );

  }

  return escapeHTML(body)
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>")
    .replace(/\n/g, "<br>");

}

function bodyText(value) {

  const div = document.createElement("div");

  div.innerHTML = bodyHTML(value);

  return div.textContent || "";

}

function rememberSelection() {

  const selection = window.getSelection();

  if (!selection || !selection.rangeCount) return;

  const range = selection.getRangeAt(0);

  if ($("entryBody").contains(range.commonAncestorContainer)) {

    savedRange = range.cloneRange();

  }

}

function restoreSelection() {

  $("entryBody").focus();

  const selection = window.getSelection();

  selection.removeAllRanges();

  if (
    savedRange &&
    $("entryBody").contains(savedRange.commonAncestorContainer)
  ) {

    selection.addRange(savedRange);

  } else {

    const range = document.createRange();

    range.selectNodeContents($("entryBody"));

    range.collapse(false);

    selection.addRange(range);

  }

}

document.addEventListener(
  "selectionchange", rememberSelection
);

document.querySelectorAll(".toolbar button").forEach(button => {

  button.addEventListener("mousedown", event => {

    event.preventDefault();

  });

});

document.querySelectorAll("[data-command]").forEach(button => {

  button.addEventListener("click", () => {

    restoreSelection();

    document.execCommand(
      button.dataset.command,
      false,
      null
    );

    rememberSelection();

  });

});

$("entryBody").addEventListener("paste", event => {

  event.preventDefault();

  const text = event.clipboardData.getData("text/plain");

  document.execCommand("insertText", false, text);

});

$("entryBody").addEventListener("drop", event => {

  event.preventDefault();

});

$("addLink").onclick = () => {

  rememberSelection();

  const value = prompt("Enter the website address:");

  if (!value) return;

  const href = safeLink(value);

  if (!href) {

    alert(
      "Please enter a valid website address beginning with https:// or http://."
    );

    return;

  }

  restoreSelection();

  const selection = window.getSelection();

  if (selection.isCollapsed) {

    const a = document.createElement("a");

    a.href = href;

    a.textContent = href;

    document.execCommand(
      "insertHTML",
      false,
      a.outerHTML
    );

  } else {

    document.execCommand("createLink", false, href);

  }

  rememberSelection();

};

$("showPhoto").onclick = () => {

  rememberSelection();

  $("photoPanel").hidden = false;

  $("photoMessage").textContent = "";

};

$("cancelPhoto").onclick = () => {

  if (uploading) return;

  $("photoPanel").hidden = true;

  $("photoFile").value = "";

  $("photoAlt").value = "";

  $("photoCaption").value = "";

};

$("uploadPhoto").onclick = async () => {

  if (!isOwner || uploading) return;

  const file = $("photoFile").files[0];

  const alt = $("photoAlt").value.trim();

  const caption = $("photoCaption").value.trim();

  const status = $("photoMessage");

  if (!file) {

    status.textContent = "Please choose a photograph.";

    return;

  }

  if (!alt) {

    status.textContent = "Please describe the photograph.";

    return;

  }

  const extensions = {

    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif"

  };

  if (!extensions[file.type]) {

    status.textContent =
      "Please choose a supported image format.";

    return;

  }

  if (file.size > 10 * 1024 * 1024) {

    status.textContent =
      "The photograph exceeds 10 MB.";

    return;

  }

  uploading = true;

  $("uploadPhoto").disabled = true;

  $("publishButton").disabled = true;

  status.textContent = "Uploading photograph...";

  try {

    const path =
      crypto.randomUUID() + "." + extensions[file.type];

    const { error } = await db.storage
      .from(PHOTO_BUCKET)
      .upload(path, file, {

        contentType: file.type,
        upsert: false

      });

    if (error) throw error;

    const { data } = db.storage
      .from(PHOTO_BUCKET)
      .getPublicUrl(path);

    const figure = document.createElement("figure");

    const img = document.createElement("img");

    img.src = data.publicUrl;

    img.alt = alt;

    figure.appendChild(img);

    if (caption) {

      const figcaption =
        document.createElement("figcaption");

      figcaption.textContent = caption;

      figure.appendChild(figcaption);

    }

    restoreSelection();

    document.execCommand(

      "insertHTML",
      false,
      figure.outerHTML + "<p><br></p>"

    );

    $("photoPanel").hidden = true;

    $("photoFile").value = "";

    $("photoAlt").value = "";

    $("photoCaption").value = "";

    editorMessage("Photograph added.");

  } catch (error) {

    status.textContent = error.message;

  } finally {

    uploading = false;

    $("uploadPhoto").disabled = false;

    $("publishButton").disabled = false;

  }

};

/*
  Three publication modes:

  now      - Publish immediately using today's date.
  schedule - Publish automatically at a future date.
  backdate - Publish immediately using a past date.
*/

function updatePublicationSettings() {

  const mode = $("publicationMode").value;

  const usesDate = mode !== "now";

  $("scheduleFields").hidden = !usesDate;

  $("publishButton").textContent = mode === "schedule"

    ? (editingId
        ? "Save Scheduled Entry"
        : "Schedule Entry")

    : mode === "backdate"

      ? (editingId
          ? "Save Backdated Entry"
          : "Publish Backdated Entry")

      : (editingId
          ? "Save Changes"
          : "Publish Entry");

  $("scheduleHelp").textContent = mode === "backdate"

    ? "Your entry will be published immediately with the selected past date and time in New York."

    : "Your entry will become publicly available at the selected date and time in New York, even when your computer is turned off.";

  $("scheduleDate").required = usesDate;

  $("scheduleTime").required = usesDate;

  syncEntryDate();

}

function syncEntryDate() {

  if ($("publicationMode").value !== "now") {

    $("entryDate").value = $("scheduleDate").value;

  } else if (

    editingId &&
    originalPublishAt &&
    Date.parse(originalPublishAt) <= Date.now()

  ) {

    $("entryDate").value = publicationDate({

      publish_at: originalPublishAt

    });

  } else {

    $("entryDate").value = today();

  }

}

$("publicationMode").onchange = () => {

  const mode = $("publicationMode").value;

  if (mode === "backdate") {

    const past = easternDateTime(
      new Date(Date.now() - 86400000)
    );

    $("scheduleDate").value = past.date;

    $("scheduleTime").value = past.time;

  } else if (mode === "schedule") {

    const next = easternDateTime(
      new Date(Date.now() + 3600000)
    );

    $("scheduleDate").value = next.date;

    $("scheduleTime").value = next.time;

  }

  updatePublicationSettings();

};

$("scheduleDate").oninput = syncEntryDate;

$("scheduleTime").oninput = syncEntryDate;

function resetEditor() {

  editingId = null;

  originalPublishAt = null;

  savedRange = null;

  $("entryDate").value = today();

  $("entryTitle").value = "";

  $("entryBody").innerHTML = "";

  $("editorHeading").textContent = "New Journal Entry";

  $("publicationMode").value = "now";

  const next = easternDateTime(
    new Date(Date.now() + 3600000)
  );

  $("scheduleDate").value = next.date;

  $("scheduleTime").value = next.time;

  $("cancelEdit").hidden = true;

  $("previewPanel").hidden = true;

  $("photoPanel").hidden = true;

  $("photoFile").value = "";

  $("photoAlt").value = "";

  $("photoCaption").value = "";

  editorMessage("");

  updatePublicationSettings();

}

function getEntryValues() {

  const title = $("entryTitle").value.trim();

  const html = sanitizeHTML(
    $("entryBody").innerHTML
  );

  const temp = document.createElement("div");

  temp.innerHTML = html;

  if (!title) {

    throw new Error("Please enter a title.");

  }

  if (!temp.textContent.trim() && !temp.querySelector("img")) {

    throw new Error("Please write your journal entry.");

  }

  let publishAt;

  const mode = $("publicationMode").value;

  if (mode === "schedule" || mode === "backdate") {

    publishAt = easternToISO(

      $("scheduleDate").value,

      $("scheduleTime").value

    );

    if (
      mode === "schedule" &&
      Date.parse(publishAt) <= Date.now()
    ) {

      throw new Error(
        "Please select a future publication date and time."
      );

    }

    if (
      mode === "backdate" &&
      Date.parse(publishAt) > Date.now()
    ) {

      throw new Error(
        "Please select a past publication date and time."
      );

    }

  } else if (

    editingId &&
    originalPublishAt &&
    Date.parse(originalPublishAt) <= Date.now()

  ) {

    publishAt = originalPublishAt;

  } else {

    publishAt = new Date().toISOString();

  }

  const entryDate = publicationDate({

    publish_at: publishAt

  });

  $("entryDate").value = entryDate;

  return {

    title,

    entry_date: entryDate,

    body: RICH_PREFIX + html,

    publish_at: publishAt

  };

}

$("previewButton").onclick = () => {

  if (uploading || saving) return;

  try {

    const entry = getEntryValues();

    $("previewTitle").textContent = entry.title;

    $("previewDate").textContent =
      formatDate(publicationDate(entry));

    $("previewBody").innerHTML = bodyHTML(entry.body);

    $("previewSchedule").textContent =

      isScheduled(entry)

        ? "Scheduled publication: " +
          formatPublication(entry.publish_at)

        : $("publicationMode").value === "backdate"

          ? "Backdated publication: " +
            formatPublication(entry.publish_at)

          : "";

    $("previewPanel").hidden = false;

    $("adminPanel").hidden = true;

    $("previewPanel").scrollIntoView({

      behavior: "smooth"

    });

  } catch (error) {

    editorMessage(error.message);

  }

};

$("closePreview").onclick = () => {

  $("previewPanel").hidden = true;

  $("adminPanel").hidden = !isOwner;

  $("adminPanel").scrollIntoView({

    behavior: "smooth"

  });

};

$("entryForm").onsubmit = async event => {

  event.preventDefault();

  if (!isOwner || saving || uploading) return;

  try {

    const entry = getEntryValues();

    saving = true;

    $("publishButton").disabled = true;

    editorMessage("Saving journal entry...");

    const wasEditing = Boolean(editingId);

    const backdated =
      $("publicationMode").value === "backdate";

    const scheduled = isScheduled(entry);

    let result;

    if (editingId) {

      result = await db.from("gratitude")

        .update(entry)

        .eq("id", editingId)

        .select("id")

        .single();

    } else {

      result = await db.from("gratitude")

        .insert(entry)

        .select("id")

        .single();

    }

    if (result.error) throw result.error;

    selectedMonth = publicationDate(entry).slice(0, 7);

    resetEditor();

    await loadEntries();

    editorMessage(

      scheduled

        ? "Entry scheduled for " +
          formatPublication(entry.publish_at) + "."

        : backdated

          ? "Entry published with the date " +
            formatDate(publicationDate(entry)) + "."

          : wasEditing

            ? "Your changes have been saved."

            : "Your journal entry has been published."

    );

  } catch (error) {

    editorMessage(error.message);

  } finally {

    saving = false;

    $("publishButton").disabled = false;

  }

};

function editEntry(entry) {

  if (!isOwner || saving || uploading) return;

  editingId = entry.id;

  originalPublishAt = entry.publish_at;

  savedRange = null;

  $("entryDate").value = publicationDate(entry);

  $("entryTitle").value = entry.title;

  $("entryBody").innerHTML = bodyHTML(entry.body);

  $("editorHeading").textContent = "Edit Journal Entry";

  if (isScheduled(entry)) {

    const p = easternDateTime(
      new Date(entry.publish_at)
    );

    $("publicationMode").value = "schedule";

    $("scheduleDate").value = p.date;

    $("scheduleTime").value = p.time;

  } else {

    $("publicationMode").value = "now";

    const p = easternDateTime(
      new Date(Date.now() + 3600000)
    );

    $("scheduleDate").value = p.date;

    $("scheduleTime").value = p.time;

  }

  $("cancelEdit").hidden = false;

  $("previewPanel").hidden = true;

  $("adminPanel").hidden = false;

  $("photoPanel").hidden = true;

  editorMessage("");

  updatePublicationSettings();

  $("adminPanel").scrollIntoView({

    behavior: "smooth"

  });

}

$("cancelEdit").onclick = () => {

  if (saving || uploading) return;

  resetEditor();

};

async function deleteEntry(entry) {

  if (!isOwner || saving || uploading) return;

  if (!confirm(

    'Permanently delete "' + entry.title + '"?'

  )) return;

  const { error } = await db.from("gratitude")

    .delete()

    .eq("id", entry.id)

    .select("id")

    .single();

  if (error) {

    message(error.message);

    return;

  }

  if (editingId === entry.id) resetEditor();

  await loadEntries();

  message("Journal entry deleted.");

}

async function addHeart(entry, button) {

  if (likedEntries.includes(entry.id) || isScheduled(entry)) {

    return;

  }

  button.disabled = true;

  try {

    const { data, error } = await db.rpc(

      "add_gratitude_heart",

      {

        p_entry_id: entry.id,

        p_visitor_id: visitorId

      }

    );

    if (error) throw error;

    if (data === null) {

      throw new Error(

        "This entry is not currently available."

      );

    }

    entry.hearts = Number(data);

    likedEntries.push(entry.id);

    try {

      localStorage.setItem(

        "gratitudeLiked",

        JSON.stringify(likedEntries)

      );

    } catch {}

    button.textContent = "♥ " + entry.hearts;

    button.setAttribute("aria-label", "Heart given");

    button.setAttribute("aria-pressed", "true");

  } catch (error) {

    button.disabled = false;

    message(error.message);

  }

}

function makeEntry(entry, scheduled = false) {

  const article = document.createElement("article");

  article.className = "entry";

  if (scheduled) {

    const badge = document.createElement("div");

    badge.className = "scheduled-label";

    badge.textContent = "Scheduled";

    article.appendChild(badge);

    const publication = document.createElement("div");

    publication.className = "scheduled-date";

    publication.textContent =

      "Publication: " +

      formatPublication(entry.publish_at);

    article.appendChild(publication);

  }

  const date = document.createElement("div");

  date.className = "date";

  date.textContent = formatDate(
    publicationDate(entry)
  );

  const title = document.createElement("h2");

  title.textContent = entry.title;

  const body = document.createElement("div");

  body.className = "entry-body";

  body.innerHTML = bodyHTML(entry.body);

  article.append(date, title, body);

  if (!scheduled) {

    const heart = document.createElement("button");

    heart.type = "button";

    heart.className = "heart";

    const liked = likedEntries.includes(entry.id);

    heart.textContent =

      (liked ? "♥ " : "♡ ") + (entry.hearts || 0);

    heart.disabled = liked;

    heart.setAttribute(

      "aria-label",

      liked ? "Heart given" : "Give this entry a heart"

    );

    heart.setAttribute("aria-pressed", String(liked));

    heart.onclick = () => addHeart(entry, heart);

    article.appendChild(heart);

  }

  if (isOwner) {

    const actions = document.createElement("div");

    actions.className = "admin-actions";

    const edit = document.createElement("button");

    edit.type = "button";

    edit.textContent = "Edit";

    edit.onclick = () => editEntry(entry);

    const remove = document.createElement("button");

    remove.type = "button";

    remove.textContent = "Delete";

    remove.onclick = () => deleteEntry(entry);

    actions.append(edit, remove);

    article.appendChild(actions);

  }

  return article;

}

function renderEntries() {

  const published = entries.filter(

    entry => !isScheduled(entry)

  );

  const scheduled = entries

    .filter(isScheduled)

    .sort((a, b) =>

      Date.parse(a.publish_at) - Date.parse(b.publish_at)

    );

  $("scheduledPanel").hidden = !isOwner;

  $("scheduledEntries").replaceChildren();

  if (isOwner) {

    if (!scheduled.length) {

      $("scheduledEntries").textContent =

        "No scheduled journal entries.";

    } else {

      scheduled.forEach(entry => {

        $("scheduledEntries").appendChild(

          makeEntry(entry, true)

        );

      });

    }

  }

  /*
    Monthly archives use the publication date
    rather than the date an entry was created.
  */

  const months = new Set([

    today().slice(0, 7)

  ]);

  published.forEach(entry => {

    const month = publicationDate(entry).slice(0, 7);

    if (month) months.add(month);

  });

  if (
    selectedMonth !== "all" &&
    !months.has(selectedMonth)
  ) {

    selectedMonth = today().slice(0, 7);

  }

  const select = $("archiveSelect");

  select.replaceChildren();

  const all = document.createElement("option");

  all.value = "all";

  all.textContent = "All Journal Entries";

  select.appendChild(all);

  Array.from(months).sort().reverse().forEach(month => {

    const option = document.createElement("option");

    option.value = month;

    option.textContent = formatMonth(month);

    select.appendChild(option);

  });

  select.value = selectedMonth;

  const query =
    $("journalSearch").value.trim().toLowerCase();

  const visible = published.filter(entry => {

    if (query) {

      return (

        entry.title + " " + bodyText(entry.body)

      ).toLowerCase().includes(query);

    }

    return selectedMonth === "all" ||

      publicationDate(entry).startsWith(selectedMonth);

  });

  $("archivePanel").hidden = false;

  $("searchPanel").hidden = false;

  $("archiveCount").hidden = false;

  $("archiveCount").textContent =

    visible.length +

    (visible.length === 1
      ? " journal entry"
      : " journal entries");

  $("entries").replaceChildren();

  if (!visible.length) {

    $("entries").textContent = query

      ? "No journal entries match your search."

      : "No journal entries for this period.";

    return;

  }

  visible.forEach(entry => {

    $("entries").appendChild(makeEntry(entry));

  });

}

$("archiveSelect").onchange = event => {

  selectedMonth = event.target.value;

  $("journalSearch").value = "";

  renderEntries();

};

$("journalSearch").oninput = renderEntries;

async function loadEntries() {

  const version = ++loadVersion;

  const collected = [];

  const ownerAtStart = isOwner;

  try {

    for (let start = 0; ; start += 500) {

      let query = db.from("gratitude")

        .select("*")

        .order("publish_at", {

          ascending: false,

          nullsFirst: false

        })

        .order("created_at", {

          ascending: false

        })

        .order("id", {

          ascending: false

        })

        .range(start, start + 499);

      if (!ownerAtStart) {

        query = query.lte(

          "publish_at",

          new Date().toISOString()

        );

      }

      const { data, error } = await query;

      if (version !== loadVersion) return;

      if (error) throw error;

      collected.push(...data);

      if (data.length < 500) break;

    }

    if (version !== loadVersion) return;

    entries = collected;

    renderEntries();

  } catch (error) {

    if (version !== loadVersion) return;

    message(

      "Unable to load journal entries: " + error.message

    );

  }

}

function applySession(session) {

  const wasOwner = isOwner;

  isOwner =

    session?.user?.id === OWNER_ID && !recoveryMode;

  $("adminPanel").hidden = !isOwner;

  $("scheduledPanel").hidden = !isOwner;

  $("ownerLogin").hidden = isOwner || recoveryMode;

  if (isOwner) {

    $("loginPanel").hidden = true;

    $("resetPanel").hidden = true;

    if (!wasOwner) resetEditor();

  } else {

    $("previewPanel").hidden = true;

    $("scheduledEntries").replaceChildren();

    entries = entries.filter(

      entry => !isScheduled(entry)

    );

    if (wasOwner) {

      resetEditor();

      $("adminPanel").hidden = true;

    }

    renderEntries();

  }

  if (recoveryMode) {

    $("resetPanel").hidden = false;

    $("loginPanel").hidden = true;

  }

}

$("ownerLogin").onclick = () => {

  if (window.self !== window.top) {

    window.open(

      SITE_URL + "?owner=1",

      "_blank",

      "noopener"

    );

    return;

  }

  $("loginPanel").hidden = false;

  $("loginPanel").scrollIntoView({

    behavior: "smooth"

  });

};

$("loginForm").onsubmit = async event => {

  event.preventDefault();

  const button = event.submitter;

  if (button) button.disabled = true;

  $("loginMessage").textContent = "Signing in...";

  try {

    const { data, error } = await db.auth.signInWithPassword({

      email: $("email").value.trim(),

      password: $("password").value

    });

    if (error) throw error;

    if (data.user.id !== OWNER_ID) {

      await db.auth.signOut();

      throw new Error(

        "This account is not authorized to manage the journal."

      );

    }

    $("password").value = "";

    $("loginMessage").textContent = "";

    applySession(data.session);

    await loadEntries();

    $("adminPanel").scrollIntoView({

      behavior: "smooth"

    });

  } catch (error) {

    $("loginMessage").textContent = error.message;

  } finally {

    if (button) button.disabled = false;

  }

};

$("forgotPassword").onclick = async () => {

  const email = $("email").value.trim();

  if (!email) {

    $("loginMessage").textContent =

      "Please enter your email address first.";

    return;

  }

  const { error } = await db.auth.resetPasswordForEmail(

    email,

    { redirectTo: SITE_URL }

  );

  $("loginMessage").textContent = error

    ? error.message

    : "Check your email for the password reset link.";

};

$("resetForm").onsubmit = async event => {

  event.preventDefault();

  const password = $("newPassword").value;

  const confirmPassword = $("confirmPassword").value;

  if (password !== confirmPassword) {

    $("resetMessage").textContent =

      "The passwords do not match.";

    return;

  }

  const { error } = await db.auth.updateUser({

    password

  });

  if (error) {

    $("resetMessage").textContent = error.message;

    return;

  }

  recoveryMode = false;

  await db.auth.signOut();

  history.replaceState(null, "", location.pathname);

  $("resetPanel").hidden = true;

  $("loginPanel").hidden = false;

  $("ownerLogin").hidden = false;

  $("loginMessage").textContent =

    "Your password has been updated. Please sign in.";

};

$("logoutButton").onclick = async () => {

  if (saving || uploading) return;

  const { error } = await db.auth.signOut();

  if (error) {

    editorMessage(error.message);

    return;

  }

  applySession(null);

  resetEditor();

  $("adminPanel").hidden = true;

  $("scheduledPanel").hidden = true;

  $("loginPanel").hidden = true;

  await loadEntries();

  window.scrollTo({

    top: 0,

    behavior: "smooth"

  });

};

db.auth.onAuthStateChange((event, session) => {

  if (event === "PASSWORD_RECOVERY") {

    recoveryMode = true;

  }

  setTimeout(() => {

    applySession(session);

    loadEntries();

  }, 0);

});

async function initialize() {

  $("year").textContent =

    easternParts(new Date()).year;

  resetEditor();

  const { data, error } = await db.auth.getSession();

  if (error) message(error.message);

  applySession(data?.session || null);

  if (

    !isOwner &&

    !recoveryMode &&

    new URLSearchParams(location.search).get("owner") === "1"

  ) {

    $("loginPanel").hidden = false;

    $("loginPanel").scrollIntoView({

      behavior: "smooth"

    });

  }

  await loadEntries();

}

initialize();

setInterval(() => {

  if (!saving && !uploading) loadEntries();

}, 30000);

document.addEventListener("visibilitychange", () => {

  if (!document.hidden && !saving && !uploading) {

    loadEntries();

  }

});

