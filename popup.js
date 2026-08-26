const captureButton = document.querySelector("#captureButton");
const optionsButton = document.querySelector("#optionsButton");
const statusElement = document.querySelector("#status");
const contextFileInput = document.querySelector("#contextFile");
const attachmentInfo = document.querySelector("#attachmentInfo");
const attachmentName = document.querySelector("#attachmentName");
const removeAttachmentButton = document.querySelector("#removeAttachment");
const MAX_ATTACHMENT_BYTES = 5_000_000;
const ATTACHMENT_KEY_PREFIX = "captiOneTimeAttachment:";

void refreshPageAccess();
void refreshShortcut();
void refreshAttachment();

contextFileInput.addEventListener("change", async () => {
  const file = contextFileInput.files?.[0];
  if (!file) {
    return;
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    contextFileInput.value = "";
    showAttachmentError("File melebihi batas 5 MB.");
    return;
  }

  const tabId = await getActiveTabId();
  if (!tabId) {
    showAttachmentError("Tab aktif tidak ditemukan.");
    return;
  }

  try {
    const dataUrl = await readFileAsDataUrl(file);
    await chrome.storage.session.set({
      [`${ATTACHMENT_KEY_PREFIX}${tabId}`]: {
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        dataUrl
      }
    });
    showAttachment(file.name);
  } catch (error) {
    showAttachmentError(
      error instanceof Error ? error.message : String(error)
    );
  }
});

removeAttachmentButton.addEventListener("click", async () => {
  const tabId = await getActiveTabId();
  if (tabId) {
    await chrome.storage.session.remove(`${ATTACHMENT_KEY_PREFIX}${tabId}`);
  }
  contextFileInput.value = "";
  hideAttachment();
});

captureButton.addEventListener("click", async () => {
  captureButton.disabled = true;
  statusElement.className = "status";
  statusElement.textContent = "Menyiapkan pemilih area…";

  try {
    const response = await chrome.runtime.sendMessage({
      type: "CAPTI_START_CAPTURE"
    });

    if (!response?.ok) {
      showBlocked(response?.error || "Capture tidak dapat dimulai.");
      return;
    }

    window.close();
  } catch (error) {
    showBlocked(error instanceof Error ? error.message : String(error));
  }
});

optionsButton.addEventListener("click", async () => {
  await chrome.runtime.openOptionsPage();
});

async function refreshPageAccess() {
  try {
    const response = await chrome.runtime.sendMessage({
      type: "CAPTI_GET_PAGE_ACCESS"
    });

    if (response?.access?.allowed) {
      statusElement.className = "status allowed";
      statusElement.textContent = `Siap digunakan pada ${response.access.hostname}.`;
      captureButton.disabled = false;
      return;
    }

    showBlocked(
      response?.access?.reason || "Halaman ini belum diizinkan."
    );
  } catch (error) {
    showBlocked(error instanceof Error ? error.message : String(error));
  }
}

async function refreshShortcut() {
  try {
    const commands = await chrome.commands.getAll();
    const captureCommand = commands.find(
      (command) => command.name === "start-study-capture"
    );
    document.querySelector("#shortcutText").textContent =
      captureCommand?.shortcut || "Belum diatur";
  } catch {
    document.querySelector("#shortcutText").textContent = "Tidak tersedia";
  }
}

async function refreshAttachment() {
  const tabId = await getActiveTabId();
  if (!tabId) {
    return;
  }
  const key = `${ATTACHMENT_KEY_PREFIX}${tabId}`;
  const stored = await chrome.storage.session.get(key);
  const attachment = stored[key];
  if (attachment?.name) {
    showAttachment(attachment.name);
  }
}

async function getActiveTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return Number.isInteger(tab?.id) ? tab.id : null;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("File tidak dapat dibaca."));
    reader.readAsDataURL(file);
  });
}

function showAttachment(name) {
  attachmentInfo.hidden = false;
  attachmentName.textContent = name;
}

function hideAttachment() {
  attachmentInfo.hidden = true;
  attachmentName.textContent = "";
}

function showAttachmentError(message) {
  attachmentInfo.hidden = false;
  attachmentName.textContent = message;
}

function showBlocked(message) {
  statusElement.className = "status blocked";
  statusElement.textContent = message;
  captureButton.disabled = true;
}
