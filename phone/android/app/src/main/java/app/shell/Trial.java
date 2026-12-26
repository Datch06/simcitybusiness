package app.shell;

import android.util.Log;
import android.webkit.WebView;

/** For the automatic try only, in a debug build: am start ... --es try play (or save, link, again, keep, reopen). */
final class Trial {
  private static final String PLAY = "document.getElementById('play')?.click()";
  // The same gesture as web/hud/download.js.
  private static final String SAVE = "(() => { const a = document.createElement('a');"
      + "a.href = URL.createObjectURL(new Blob(['{}'], { type: 'application/json' }));"
      + "a.download = 'company-try.json'; document.body.append(a); a.click(); a.remove(); })()";
  // "link": the code came with the start, the player says yes. "again": a later start, from the first screen.
  private static final String YES = "document.querySelector('[data-f=useIt]')?.click()";
  private static final String BACK = "document.getElementById('link')?.click()";
  private static final String SEEN = "'door=' + !!document.getElementById('door') + ' canvas=' + !!document.querySelector('canvas')"
      + " + ' office=' + !!document.querySelector('[data-f=give]')";

  // "keep": plays and gives a job. "reopen": a later start. Both say which company is there, and whether it is kept.
  private static String company(boolean give) {
    return "(async () => { const at = document.querySelector('script[type=module]').src.replace('start.js', 'api.js');"
        + "const { api } = await import(at);"
        + (give ? "await api('POST', '/api/missions', { title: 'Kept 4711', brief: '' });" : "")
        + "const s = await api('GET', '/api/state');"
        + "window.tried = 'since=' + s.company.createdAt + ' job=' + s.missions.some((m) => m.title === 'Kept 4711')"
        + " + ' unsaved=' + ('unsaved' in document.documentElement.dataset); })().catch((e) => { window.tried = 'error=' + e; })";
  }

  static void run(WebView view, String wanted) {
    if ("keep".equals(wanted) || "reopen".equals(wanted)) {
      view.postDelayed(() -> view.evaluateJavascript(PLAY, null), 4000);
      view.postDelayed(() -> view.evaluateJavascript(company("keep".equals(wanted)), null), 30000);
      view.postDelayed(() -> view.evaluateJavascript("window.tried", (seen) -> Log.i("try", wanted + " " + seen)), 40000);
      return;
    }
    String first = "save".equals(wanted) ? SAVE : "link".equals(wanted) ? YES : "again".equals(wanted) ? BACK : PLAY;
    view.postDelayed(() -> view.evaluateJavascript(first, null), 4000);
    view.postDelayed(() -> view.evaluateJavascript(SEEN, (seen) -> Log.i("try", wanted + " " + seen)), 30000);
  }
}
