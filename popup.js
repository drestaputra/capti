const captureButton = document.querySelector("#captureButton");
const optionsButton = document.querySelector("#optionsButton");
const statusElement = document.querySelector("#status");

void refreshPageAccess();
void refreshShortcut();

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

function showBlocked(message) {
  statusElement.className = "status blocked";
  statusElement.textContent = message;
  captureButton.disabled = true;
}
