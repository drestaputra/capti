const apiKeyInput = document.querySelector("#apiKey");
const modelInput = document.querySelector("#model");
const providerInput = document.querySelector("#provider");
const openaiSettings = document.querySelector("#openaiSettings");
const codexSettings = document.querySelector("#codexSettings");
const codexBridgeUrlInput = document.querySelector("#codexBridgeUrl");
const testCodexButton = document.querySelector("#testCodex");
const statusElement = document.querySelector("#status");
const saveButton = document.querySelector("#save");
const currentShortcutElement = document.querySelector("#currentShortcut");
const configureShortcutButton = document.querySelector("#configureShortcut");

void restoreSettings();
void restoreShortcut();

providerInput.addEventListener("change", updateProviderVisibility);

saveButton.addEventListener("click", async () => {
  statusElement.className = "status";
  statusElement.textContent = "";

  const apiKey = apiKeyInput.value.trim();
  const model = modelInput.value.trim();
  const provider = providerInput.value;
  const codexBridgeUrl = normalizeBridgeUrl(codexBridgeUrlInput.value);

  if (provider === "openai" && apiKey && !apiKey.startsWith("sk-")) {
    showError("Format API key tidak dikenali. Biasanya dimulai dengan sk-.");
    return;
  }

  if (provider === "openai" && !apiKey) {
    showError("Isi OpenAI API key atau pilih integrasi Codex CLI.");
    return;
  }

  if (provider === "codex" && !codexBridgeUrl) {
    showError("URL bridge harus memakai http://127.0.0.1:3210.");
    return;
  }

  if (!/^[a-zA-Z0-9._-]{1,80}$/.test(model)) {
    showError("Nama model hanya boleh berisi huruf, angka, titik, garis, atau underscore.");
    return;
  }

  await chrome.storage.local.set({
    openaiApiKey: apiKey,
    model,
    provider,
    codexBridgeUrl
  });

  statusElement.textContent = "Pengaturan berhasil disimpan.";
});

testCodexButton.addEventListener("click", async () => {
  statusElement.className = "status";
  statusElement.textContent = "Menguji Codex bridge...";

  const codexBridgeUrl = normalizeBridgeUrl(codexBridgeUrlInput.value);
  if (!codexBridgeUrl) {
    showError("URL bridge harus memakai http://127.0.0.1:3210.");
    return;
  }

  try {
    const response = await fetch(`${codexBridgeUrl}/health`, {
      headers: {
        "X-Capti-Extension-Id": chrome.runtime.id
      }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload?.ok !== true) {
      throw new Error(payload?.error || `Status ${response.status}`);
    }
    statusElement.textContent = `Codex bridge aktif. ${payload.auth || "Login terverifikasi."}`;
  } catch (error) {
    showError(
      `Codex bridge tidak dapat dihubungi: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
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
    "model",
    "provider",
    "codexBridgeUrl"
  ]);

  apiKeyInput.value = settings.openaiApiKey || "";
  modelInput.value = settings.model || "gpt-5.6-sol";
  providerInput.value = settings.provider === "codex" ? "codex" : "openai";
  codexBridgeUrlInput.value =
    normalizeBridgeUrl(settings.codexBridgeUrl) || "http://127.0.0.1:3210";
  updateProviderVisibility();
}

function updateProviderVisibility() {
  const useCodex = providerInput.value === "codex";
  openaiSettings.hidden = useCodex;
  codexSettings.hidden = !useCodex;
}

function normalizeBridgeUrl(value) {
  try {
    const parsed = new URL(String(value || "").trim());
    if (
      parsed.protocol !== "http:" ||
      parsed.hostname !== "127.0.0.1" ||
      parsed.port !== "3210" ||
      (parsed.pathname !== "/" && parsed.pathname !== "") ||
      parsed.search ||
      parsed.hash
    ) {
      return "";
    }
    return "http://127.0.0.1:3210";
  } catch {
    return "";
  }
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
