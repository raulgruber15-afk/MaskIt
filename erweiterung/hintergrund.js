// Ein Klick auf das Symbol in der Symbolleiste oeffnet die Seitenleiste.
// Sonst tut der Hintergrund nichts: er liest keine Seiten und schickt nichts.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});
