let overlay = null;
let tabList = [];
let cycleIndex = 0;
let pendingFastSwitch = false;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'CYCLE_COMMAND') {
        if (!overlay) {
            tabList = msg.tabs;
            cycleIndex = 1; // target the previously active tab
            if (cycleIndex >= tabList.length) cycleIndex = 0;

            if (pendingFastSwitch) {
                // The user released Ctrl before the extension finished fetching tabs! Fast switch immediately.
                pendingFastSwitch = false;
                const selectedTabId = tabList[cycleIndex].id;
                chrome.runtime.sendMessage({ action: 'SWITCH_TAB', tabId: selectedTabId });
                return;
            }

            renderOverlay();
        } else {
            cycleIndex = (cycleIndex + 1) % tabList.length;
            updateSelection();
        }
        sendResponse({ success: true });
    }
});

// Detect Alt or Control key release to commit the switch
document.addEventListener('keyup', (e) => {
    if (e.key === 'Alt' || e.key === 'Control') {
        if (overlay) {
            const selectedTabId = tabList[cycleIndex].id;
            chrome.runtime.sendMessage({ action: 'SWITCH_TAB', tabId: selectedTabId });
            removeOverlay();
        } else {
            // Fast switch detected: user released modifier before overlay even rendered
            pendingFastSwitch = true;
            setTimeout(() => { pendingFastSwitch = false; }, 500); // expire after 500ms
        }
    }
}, true);

// Also hide on Escape
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay) {
        chrome.runtime.sendMessage({ action: 'CANCEL_CYCLE' });
        removeOverlay();
    }
}, true);

// Failsafe: if window loses focus, close the overlay so it doesn't get permanently stuck
window.addEventListener('blur', () => {
    if (overlay) {
        chrome.runtime.sendMessage({ action: 'CANCEL_CYCLE' });
        removeOverlay();
    }
});

function renderOverlay() {
    if (document.getElementById('lru-tab-cycler-overlay')) return;

    overlay = document.createElement('div');
    overlay.id = 'lru-tab-cycler-overlay';

    const container = document.createElement('div');
    container.className = 'lru-container';

    const maxTabs = tabList.length;

    for (let i = 0; i < maxTabs; i++) {
        const t = tabList[i];
        const item = document.createElement('div');
        item.className = 'lru-tab-item' + (i === cycleIndex ? ' selected' : '');
        item.dataset.index = i;

        const previewContainer = document.createElement('div');
        previewContainer.className = 'lru-preview';
        if (t.preview) {
            previewContainer.style.backgroundImage = `url(${t.preview})`;
        } else {
            previewContainer.classList.add('no-preview');
            previewContainer.innerText = 'No Preview';
        }

        const info = document.createElement('div');
        info.className = 'lru-info';

        const icon = document.createElement('img');
        icon.className = 'lru-icon';
        icon.src = t.favIconUrl || 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNiAxNiI+PHBhdGggZD0iTTggMGExIDEgMCAwMSAxIDFoNWEyIDIgMCAwMTEuNzMyIDEuNWgtdjExYTEgMSAwIDAxLTEgMUgxYTEgMSAwIDAxLTEtMVYzLjVhMiAyIDAgMDExLjczMi0xLjVIOWExIDEgMCAwMTEtMVptMCAySDEuOTg2QTQgNCAwIDAwMiAydi4wMUwxNSA2LjAxVjJhLjA3NS4wNzUgMCAMDAwLS4wMTVBMy45OTMgMy45OTMgMCAwMDIgMkg4em0tNyA1djdhMSAxIDAgMDAxIDFoaTEyYTEgMSAwIDAwMS0xdjctSDF6IiBmaWxsPSIjOTk5Ii8+PC9zdmc+'; // Fallback icon

        const title = document.createElement('span');
        title.className = 'lru-title';
        title.textContent = t.title;

        info.appendChild(icon);
        info.appendChild(title);
        item.appendChild(previewContainer);
        item.appendChild(info);

        // Add hover to update selection index
        item.addEventListener('mouseenter', () => {
            cycleIndex = i;
            updateSelection();
        });

        // Add click to immediately jump to the tab
        item.addEventListener('click', () => {
            if (overlay) {
                const selectedTabId = tabList[cycleIndex].id;
                chrome.runtime.sendMessage({ action: 'SWITCH_TAB', tabId: selectedTabId });
                removeOverlay();
            }
        });

        container.appendChild(item);
    }

    overlay.appendChild(container);
    document.body.appendChild(overlay);
}

function updateSelection() {
    if (!overlay) return;
    const items = overlay.querySelectorAll('.lru-tab-item');
    items.forEach((item, i) => {
        if (i === cycleIndex) {
            item.classList.add('selected');
            item.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        } else {
            item.classList.remove('selected');
        }
    });
}

function removeOverlay() {
    if (overlay) {
        overlay.remove();
        overlay = null;
    }
}
