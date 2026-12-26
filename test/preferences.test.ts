import { config, version } from "../package.json";
import { getPref, setPref } from "../src/utils/prefs";

type PreferencesWindow = Window & {
  Zotero_Preferences: {
    waitForFirstPaneLoad(): Promise<void>;
    navigateToPane(id: string): Promise<void>;
  };
};

describe("Zotero 11 integration", function () {
  this.timeout(20000);

  it("is active and compatible in the Zotero plugin manager", async function () {
    assert.match(Zotero.version, /^11\./);
    const { AddonManager } = ChromeUtils.importESModule(
      "resource://gre/modules/AddonManager.sys.mjs",
    );
    const plugin = await AddonManager.getAddonByID(config.addonID);
    assert.equal(plugin?.version, version);
    assert.isTrue(plugin?.isCompatible);
    assert.isTrue(plugin?.isActive);
    const win = Zotero.getMainWindow();
    assert.isFunction(win?.customElements.get("translator-plugin-panel"));
  });

  it("loads all four menus and saves a changed translation service", async function () {
    const paneID = `zotero-prefpane-${config.addonRef}`;
    const previous = getPref("translateSource");
    const win = Zotero.Utilities.Internal.openPreferences(
      paneID,
    ) as unknown as PreferencesWindow;

    try {
      await new Promise<void>((resolve) => {
        win.addEventListener("load", () => resolve(), { once: true });
      });
      const prefs = win.Zotero_Preferences;
      await prefs.waitForFirstPaneLoad();
      const doc = win.document;
      const pane = doc.getElementById(paneID);
      assert.isNotNull(pane, "Translate preference pane did not load");

      const menu = (name: string) =>
        pane!.querySelector(`#${config.addonRef}-${name}`) as XUL.MenuList;
      for (const name of [
        "sentenceServices",
        "wordServices",
        "langfrom",
        "langto",
      ]) {
        const list = menu(name);
        assert.isNotNull(list, `Missing ${name} menu`);
        assert.isAbove(list.querySelectorAll("menuitem").length, 1, name);
      }

      // Exercise the real XUL command handler without sending any requests.
      const services = menu("sentenceServices");
      assert.equal(services.value, previous);
      const next = previous === "google" ? "googleapi" : "google";
      services.value = next;
      const command = doc.createEvent("Event");
      command.initEvent("command", true, true);
      services.dispatchEvent(command);
      assert.equal(getPref("translateSource"), next);

      await prefs.navigateToPane("zotero-prefpane-general");
      await prefs.navigateToPane(paneID);
      assert.strictEqual(menu("sentenceServices"), services);
      assert.equal(services.value, next);
    } finally {
      win.close();
      setPref("translateSource", previous);
    }
  });
});
