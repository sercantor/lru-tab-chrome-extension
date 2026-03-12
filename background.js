let mruList = [];
let tabPreviews = {};
let isCycling = false;
let cycleTimer;

// Initialize MRU on load
chrome.tabs.query({ windowType: 'normal' }, (tabs) => {
    // Basic init - doesn't have true MRU order, but populates the list
    mruList = tabs.map(t => t.id);
});

chrome.tabs.onActivated.addListener(activeInfo => {
    if (isCycling) return; // Ignore activations while cycling commands are active

    // Move to front
    mruList = mruList.filter(id => id !== activeInfo.tabId);
    mruList.unshift(activeInfo.tabId);

    // Capture preview of newly activated tab (after a slight delay so it renders)
    setTimeout(() => {
        captureActiveTab(activeInfo.windowId);
    }, 500);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.active) {
        setTimeout(() => {
            captureActiveTab(tab.windowId);
        }, 500);
    }
});

chrome.tabs.onRemoved.addListener(tabId => {
    mruList = mruList.filter(id => id !== tabId);
    delete tabPreviews[tabId];
});

function captureActiveTab(windowId) {
    chrome.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 20 }, dataUrl => {
        if (chrome.runtime.lastError) return;
        chrome.tabs.query({ active: true, windowId }, tabs => {
            if (tabs[0]) {
                tabPreviews[tabs[0].id] = dataUrl;
            }
        });
    });
}

// Commands
chrome.commands.onCommand.addListener(command => {
    if (command === 'cycle-tabs') {
        isCycling = true;
        clearTimeout(cycleTimer);

        // Reset cycling state after 3 seconds of inactivity
        cycleTimer = setTimeout(() => { isCycling = false; }, 3000);

        chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
            if (!tabs[0]) return;
            const currentTabId = tabs[0].id;

            // Send the list of tabs with previews
            chrome.tabs.query({ currentWindow: true }, allTabs => {
                const tabsData = mruList
                    .map(id => allTabs.find(t => t.id === id))
                    .filter(t => t) // only tabs in this window
                    .map(t => ({
                        id: t.id,
                        title: t.title,
                        url: t.url,
                        favIconUrl: t.favIconUrl,
                        preview: tabPreviews[t.id] || null
                    }));

                chrome.tabs.sendMessage(currentTabId, { action: 'CYCLE_COMMAND', tabs: tabsData }, response => {
                    if (chrome.runtime.lastError) {
                        console.warn("Content script not injected or page not ready.");
                    }
                });
            });
        });
    }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'SWITCH_TAB') {
        isCycling = false;
        clearTimeout(cycleTimer);

        mruList = mruList.filter(id => id !== msg.tabId);
        mruList.unshift(msg.tabId);

        chrome.tabs.update(msg.tabId, { active: true });
    } else if (msg.action === 'CANCEL_CYCLE') {
        isCycling = false;
        clearTimeout(cycleTimer);
    } else if (msg.action === 'REQUEST_CYCLE_END_FOCUS') {
        // Fallback or explicit focus mechanics could go here
    }
});
