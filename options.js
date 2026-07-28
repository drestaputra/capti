const apiKeyInput = document.querySelector("#apiKey");
const modelInput = document.querySelector("#model");
const statusElement = document.querySelector("#status");
const saveButton = document.querySelector("#save");
const currentShortcutElement = document.querySelector("#currentShortcut");
const configureShortcutButton = document.querySelector("#configureShortcut");

void restoreSettings();
void restoreShortcut();

saveButton.addEventListener("click", async () => {
  statusElement.className = "status";
  statusElement.textContent = "";

  const apiKey = apiKeyInput.value.trim();
  const model = modelInput.value.trim();

  if (apiKey && !apiKey.startsWith("sk-")) {
    showError("Format API key tidak dikenali. Biasanya dimulai dengan sk-.");
    return;
  }

  if (!/^[a-zA-Z0-9._-]{1,80}$/.test(model)) {
    showError("Nama model hanya boleh berisi huruf, angka, titik, garis, atau underscore.");
    return;
  }

  await chrome.storage.local.set({
    openaiApiKey: apiKey,
    model
  });

  statusElement.textContent = "Pengaturan berhasil disimpan.";
});

configureShortcutButton.addEventListener("click", async () => {
  try {
    await chrome.tabs.create({
      url: "chrome://extensions/shortcuts"
    });
  } catch (error) {
    showError(
      `Buka chrome://extensions/shortcuts secara manual: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
});

async function restoreSettings() {
  const settings = await chrome.storage.local.get([
    "openaiApiKey",
    "model"
  ]);

  apiKeyInput.value = settings.openaiApiKey || "";
  modelInput.value = settings.model || "gpt-5.6-sol";
}

async function restoreShortcut() {
  try {
    const commands = await chrome.commands.getAll();
    const captureCommand = commands.find(
      (command) => command.name === "start-study-capture"
    );
    currentShortcutElement.textContent =
      captureCommand?.shortcut || "Belum diatur";
  } catch {
    currentShortcutElement.textContent = "Tidak dapat dibaca";
  }
}

function showError(message) {
  statusElement.className = "status error";
  statusElement.textContent = message;
}
