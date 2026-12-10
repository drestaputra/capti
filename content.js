(() => {
  if (globalThis.__CAPTI_STUDY_TUTOR_LOADED__) {
    return;
  }
  globalThis.__CAPTI_STUDY_TUTOR_LOADED__ = true;

  const state = {
    selectionRoot: null,
    selectionBox: null,
    startX: 0,
    startY: 0,
    dragging: false,
    captureId: 0,
    answerElement: null,
    markers: [],
    markerFrame: 0
  };

  const primaryButton = 1;
  const secondaryButton = 2;
  const captureButtons = primaryButton | secondaryButton;
  let mouseShortcutActive = false;
  let suppressedButtons = 0;

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "CAPTI_START_SELECTION") {
      beginSelection();
    }
  });

  window.addEventListener("scroll", scheduleMarkerUpdate, true);
  window.addEventListener("resize", scheduleMarkerUpdate);
  window.addEventListener("mousedown", onMouseShortcut, true);
  window.addEventListener("mouseup", (event) => {
    if (event.isTrusted && (event.buttons & captureButtons) === 0) {
      mouseShortcutActive = false;
    }
  }, true);
  window.addEventListener("blur", () => {
    mouseShortcutActive = false;
    suppressedButtons = 0;
  });
  window.addEventListener("click", suppressShortcutClick, true);
  window.addEventListener("dblclick", suppressShortcutClick, true);
  window.addEventListener("auxclick", suppressShortcutClick, true);
  window.addEventListener("contextmenu", suppressShortcutClick, true);

  function onMouseShortcut(event) {
    if (!event.isTrusted || (event.button !== 0 && event.button !== 2)) {
      return;
    }

    if ((event.buttons & captureButtons) !== captureButtons) {
      mouseShortcutActive = false;
      suppressedButtons &= ~(event.button === 0 ? primaryButton : secondaryButton);
      return;
    }

    suppressedButtons = captureButtons;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (mouseShortcutActive) {
      return;
    }

    mouseShortcutActive = true;
    void captureArea({
      x: 0,
      y: 0,
      width: window.innerWidth,
      height: window.innerHeight
    });
  }

  function suppressShortcutClick(event) {
    if (!event.isTrusted) {
      return;
    }

    const button = event.button === 0 && event.detail > 0
      ? primaryButton
      : event.button === 2 ? secondaryButton : 0;
    if (suppressedButtons & button) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  function beginSelection() {
    cleanupSelection();

    const root = document.createElement("div");
    root.id = "capti-selection-root";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", "Pilih area latihan");

    const selectionBox = document.createElement("div");
    selectionBox.className = "capti-selection-box";
    selectionBox.hidden = true;

    root.append(selectionBox);
    document.documentElement.append(root);

    state.selectionRoot = root;
    state.selectionBox = selectionBox;

    root.addEventListener("pointerdown", onSelectionStart);
    root.addEventListener("pointermove", onSelectionMove);
    root.addEventListener("pointerup", onSelectionEnd);
    root.addEventListener("pointercancel", cleanupSelection);
    document.addEventListener("keydown", onSelectionKeydown, true);
  }

  function onSelectionStart(event) {
    if (event.button !== 0) {
      return;
    }

    state.dragging = true;
    state.startX = clamp(event.clientX, 0, window.innerWidth);
    state.startY = clamp(event.clientY, 0, window.innerHeight);

    state.selectionBox.hidden = false;
    updateSelectionBox(state.startX, state.startY);
    state.selectionRoot.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function onSelectionMove(event) {
    if (!state.dragging) {
      return;
    }
    updateSelectionBox(event.clientX, event.clientY);
    event.preventDefault();
  }

  function onSelectionEnd(event) {
    if (!state.dragging) {
      return;
    }

    state.dragging = false;
    const endX = clamp(event.clientX, 0, window.innerWidth);
    const endY = clamp(event.clientY, 0, window.innerHeight);
    void captureArea(normalizeRect(state.startX, state.startY, endX, endY));
  }

  async function captureArea(rect) {
    cleanupSelection();

    if (rect.width < 12 || rect.height < 12) {
      return;
    }

    const captureId = ++state.captureId;
    state.answerElement?.remove();
    state.answerElement = null;

    try {
      const optionCandidates = collectOptionCandidates(rect);
      await nextPaint();
      const response = await chrome.runtime.sendMessage({
        type: "CAPTI_CAPTURE_REQUEST",
        rect
      });

      if (!response?.ok) {
        return;
      }

      const croppedImage = await cropScreenshot(response.dataUrl, rect);
      await analyzeImage(croppedImage, rect, optionCandidates, captureId);
    } catch (error) {
      console.debug("Capti tidak dapat memproses capture.", error);
    }
  }

  function onSelectionKeydown(event) {
    if (event.key === "Escape" && state.selectionRoot) {
      event.preventDefault();
      cleanupSelection();
    }
  }

  function updateSelectionBox(clientX, clientY) {
    const x = clamp(clientX, 0, window.innerWidth);
    const y = clamp(clientY, 0, window.innerHeight);
    const rect = normalizeRect(state.startX, state.startY, x, y);

    Object.assign(state.selectionBox.style, {
      left: `${rect.x}px`,
      top: `${rect.y}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`
    });
  }

  function cleanupSelection() {
    document.removeEventListener("keydown", onSelectionKeydown, true);
    state.selectionRoot?.remove();
    state.selectionRoot = null;
    state.selectionBox = null;
    state.dragging = false;
  }

  async function cropScreenshot(dataUrl, rect) {
    const image = await loadImage(dataUrl);
    const scaleX = image.naturalWidth / window.innerWidth;
    const scaleY = image.naturalHeight / window.innerHeight;

    const sourceX = Math.max(0, Math.round(rect.x * scaleX));
    const sourceY = Math.max(0, Math.round(rect.y * scaleY));
    const sourceWidth = Math.min(
      image.naturalWidth - sourceX,
      Math.max(1, Math.round(rect.width * scaleX))
    );
    const sourceHeight = Math.min(
      image.naturalHeight - sourceY,
      Math.max(1, Math.round(rect.height * scaleY))
    );

    const canvas = document.createElement("canvas");
    canvas.width = sourceWidth;
    canvas.height = sourceHeight;

    const context = canvas.getContext("2d", { alpha: false });
    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      sourceWidth,
      sourceHeight
    );

    return canvas.toDataURL("image/jpeg", 0.9);
  }

  function loadImage(dataUrl) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Screenshot tidak dapat dibaca."));
      image.src = dataUrl;
    });
  }

  async function analyzeImage(imageDataUrl, captureRect, optionCandidates, captureId) {
    const response = await chrome.runtime.sendMessage({
      type: "CAPTI_ANALYZE_IMAGE",
      imageDataUrl,
      options: optionCandidates.map((candidate) => ({
        text: candidate.text
      }))
    });

    if (!response?.ok) {
      return;
    }

    if (response.data.answerType === "text") {
      if (captureId === state.captureId) {
        showTextAnswer(response.data.choiceText);
      }
      return;
    }

    const target = findChoiceElement(response.data, optionCandidates, captureRect);
    if (target) {
      addChoiceMarker(target);
    }
  }

  function collectOptionCandidates(captureRect) {
    const rawCandidates = [];
    const semanticSelector = [
      "button",
      "label",
      "[role='button']",
      "[role='radio']",
      "[role='option']",
      "[role='checkbox']",
      "input[type='radio']",
      "input[type='checkbox']"
    ].join(",");

    for (const element of document.querySelectorAll(semanticSelector)) {
      addOptionCandidate(rawCandidates, element, captureRect);
    }

    const optionPrefix = /^(?:[A-H]|[1-9]|10)\s*[\.\):\-]\s+/i;
    for (const element of document.querySelectorAll("div, span, p, li")) {
      const text = getElementText(element);
      if (optionPrefix.test(text)) {
        addOptionCandidate(rawCandidates, element, captureRect);
      }
    }

    const candidatesByText = new Map();
    for (const candidate of rawCandidates) {
      const key = normalizeText(candidate.text);
      const existing = candidatesByText.get(key);
      if (
        !existing ||
        elementArea(candidate.element) > elementArea(existing.element)
      ) {
        candidatesByText.set(key, candidate);
      }
    }

    return [...candidatesByText.values()]
      .sort((left, right) => {
        const leftRect = left.element.getBoundingClientRect();
        const rightRect = right.element.getBoundingClientRect();
        return leftRect.top - rightRect.top || leftRect.left - rightRect.left;
      })
      .slice(0, 20);
  }

  function addOptionCandidate(candidates, originalElement, captureRect) {
    const element =
      originalElement.labels?.[0] ||
      originalElement.closest("label") ||
      originalElement;
    const elementRect = element.getBoundingClientRect();
    const text = getElementText(element);

    if (
      !text ||
      text.length > 500 ||
      elementRect.width < 8 ||
      elementRect.height < 8 ||
      !rectsIntersect(elementRect, captureRect)
    ) {
      return;
    }

    candidates.push({ element, text });
  }

  function findChoiceElement(result, optionCandidates, captureRect) {
    const wantedText = normalizeText(result?.choiceText);
    const wantedWithoutLabel = stripOptionLabel(wantedText);
    const wantedLabel = normalizeText(result?.choiceLabel).replace(
      /[\.\):\-]+$/,
      ""
    );
    let bestMatch = null;
    let bestScore = 0;

    for (const candidate of optionCandidates) {
      const candidateText = normalizeText(candidate.text);
      const score = scoreChoiceText(
        candidateText,
        wantedText,
        wantedWithoutLabel,
        wantedLabel
      );

      if (score > bestScore) {
        bestScore = score;
        bestMatch = candidate.element;
      }
    }

    if (bestScore < 70) {
      const broadSelector = [
        "button",
        "label",
        "[role='button']",
        "[role='radio']",
        "[role='option']",
        "[role='checkbox']",
        "div",
        "span",
        "p",
        "li"
      ].join(",");
      let scanned = 0;

      for (const element of document.querySelectorAll(broadSelector)) {
        if (++scanned > 5000) {
          break;
        }

        const rect = element.getBoundingClientRect();
        const text = getElementText(element);
        if (
          !text ||
          text.length > 500 ||
          rect.width < 8 ||
          rect.height < 8 ||
          !rectsIntersect(rect, captureRect)
        ) {
          continue;
        }

        const score = scoreChoiceText(
          normalizeText(text),
          wantedText,
          wantedWithoutLabel,
          wantedLabel
        );
        if (score > bestScore) {
          bestScore = score;
          bestMatch = element;
        }
      }
    }

    return bestScore >= 70 ? bestMatch : null;
  }

  function scoreChoiceText(
    candidateText,
    wantedText,
    wantedWithoutLabel,
    wantedLabel
  ) {
    const candidateWithoutLabel = stripOptionLabel(candidateText);
    let score = 0;

    if (candidateText === wantedText) {
      score = 100;
    } else if (
      wantedWithoutLabel &&
      candidateWithoutLabel === wantedWithoutLabel
    ) {
      score = 95;
    } else if (
      wantedText.length >= 12 &&
      (candidateText.includes(wantedText) ||
        wantedText.includes(candidateText))
    ) {
      score = 75;
    } else if (
      wantedWithoutLabel.length >= 12 &&
      (candidateWithoutLabel.includes(wantedWithoutLabel) ||
        wantedWithoutLabel.includes(candidateWithoutLabel))
    ) {
      score = 70;
    }

    if (
      wantedLabel &&
      new RegExp(`^${escapeRegExp(wantedLabel)}\\s*[.\\):\\-]`).test(
        candidateText
      )
    ) {
      score += 5;
    }

    return score;
  }

  function addChoiceMarker(target) {
    const existing = state.markers.find((marker) => marker.target === target);
    if (existing) {
      positionMarker(existing);
      return;
    }

    const markerElement = document.createElement("span");
    markerElement.className = "capti-choice-marker";
    markerElement.setAttribute("aria-hidden", "true");
    document.documentElement.append(markerElement);

    const marker = {
      target,
      element: markerElement
    };
    state.markers.push(marker);
    positionMarker(marker);
  }

  function showTextAnswer(text) {
    if (!state.answerElement) {
      state.answerElement = document.createElement("output");
      state.answerElement.className = "capti-text-answer";
      document.documentElement.append(state.answerElement);
    }

    state.answerElement.textContent = text;
  }

  function scheduleMarkerUpdate() {
    if (state.markerFrame) {
      return;
    }

    state.markerFrame = requestAnimationFrame(() => {
      state.markerFrame = 0;
      state.markers = state.markers.filter((marker) => {
        if (!marker.target.isConnected) {
          marker.element.remove();
          return false;
        }

        positionMarker(marker);
        return true;
      });
    });
  }

  function positionMarker(marker) {
    const rect = marker.target.getBoundingClientRect();
    const isVisible =
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < window.innerHeight &&
      rect.left < window.innerWidth;

    marker.element.hidden = !isVisible;
    if (!isVisible) {
      return;
    }

    marker.element.style.left =
      `${clamp(rect.right - 14, 2, window.innerWidth - 10)}px`;
    marker.element.style.top =
      `${clamp(rect.top + rect.height / 2 - 4, 2, window.innerHeight - 10)}px`;
  }

  function getElementText(element) {
    return String(
      element.innerText ||
        element.getAttribute("aria-label") ||
        element.textContent ||
        ""
    )
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeText(value) {
    return String(value || "")
      .normalize("NFKC")
      .replace(/[“”‘’]/g, "'")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function stripOptionLabel(value) {
    return value.replace(/^(?:[a-h]|[1-9]|10)\s*[\.\):\-]\s*/i, "");
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function elementArea(element) {
    const rect = element.getBoundingClientRect();
    return rect.width * rect.height;
  }

  function rectsIntersect(elementRect, captureRect) {
    return (
      elementRect.right > captureRect.x &&
      elementRect.left < captureRect.x + captureRect.width &&
      elementRect.bottom > captureRect.y &&
      elementRect.top < captureRect.y + captureRect.height
    );
  }

  function normalizeRect(startX, startY, endX, endY) {
    return {
      x: Math.min(startX, endX),
      y: Math.min(startY, endY),
      width: Math.abs(endX - startX),
      height: Math.abs(endY - startY)
    };
  }

  function clamp(value, minimum, maximum) {
    return Math.min(Math.max(value, minimum), maximum);
  }

  function nextPaint() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  }
})();
