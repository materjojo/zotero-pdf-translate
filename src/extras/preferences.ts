/* eslint-disable no-restricted-globals */
import { config } from "../../package.json";

// Zotero 11 dispatches a non-bubbling load on each child of the pane
// container after it has inserted the markup and synced the preferences.
// The event path for load ends at document, so window never sees it.
function onPaneLoad(event: Event) {
  const pane = event.target as Element | null;
  if (pane?.id !== `zotero-prefpane-${config.addonRef}`) {
    return;
  }
  document.removeEventListener("load", onPaneLoad, true);
  // @ts-expect-error - Plugin instance is not typed
  Zotero[config.addonInstance]?.hooks.onPrefsLoad(event);
}

document.addEventListener("load", onPaneLoad, true);
