#if DEBUG
import WebKit

/// For the automatic try only, in a debug build: the application launched with "-try play" (or save, link, again, keep, reopen).
enum Trial {
    private static let play = "document.getElementById('play')?.click()"
    // The same gesture as web/hud/download.js.
    private static let save = "(() => { const a = document.createElement('a');"
        + "a.href = URL.createObjectURL(new Blob(['{}'], { type: 'application/json' }));"
        + "a.download = 'company-try.json'; document.body.append(a); a.click(); a.remove(); })()"
    // "link": the code came with the start, the player says yes. "again": a later start, from the first screen.
    private static let yes = "document.querySelector('[data-f=useIt]')?.click()"
    private static let back = "document.getElementById('link')?.click()"
    private static let seen = "'door=' + !!document.getElementById('door') + ' canvas=' + !!document.querySelector('canvas')"
        + " + ' office=' + !!document.querySelector('[data-f=give]')"

    // "keep": plays and gives a job. "reopen": a later start. Both say which company is there, and whether it is kept.
    private static func company(give: Bool) -> String {
        "(async () => { const at = document.querySelector('script[type=module]').src.replace('start.js', 'api.js');"
            + "const { api } = await import(at);"
            + (give ? "await api('POST', '/api/missions', { title: 'Kept 4711', brief: '' });" : "")
            + "const s = await api('GET', '/api/state');"
            + "window.tried = 'since=' + s.company.createdAt + ' job=' + s.missions.some((m) => m.title === 'Kept 4711')"
            + " + ' unsaved=' + ('unsaved' in document.documentElement.dataset); })().catch((e) => { window.tried = 'error=' + e; })"
    }

    private static func write(_ text: String) {
        let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        try? "\(text)\n".write(to: folder.appendingPathComponent("try.txt"), atomically: true, encoding: .utf8)
    }

    static func run(_ web: WKWebView) {
        guard let wanted = UserDefaults.standard.string(forKey: "try") else { return }
        if wanted == "keep" || wanted == "reopen" {
            DispatchQueue.main.asyncAfter(deadline: .now() + 4) { web.evaluateJavaScript(play) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 12) { web.evaluateJavaScript(company(give: wanted == "keep")) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 18) {
                web.evaluateJavaScript("window.tried") { value, _ in write("\(wanted) \(value as? String ?? "?")") }
            }
            return
        }
        let first = ["save": save, "link": yes, "again": back][wanted] ?? play
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { web.evaluateJavaScript(first) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
            web.evaluateJavaScript(seen) { value, _ in
                write("\(wanted) \(value as? String ?? "?")")
            }
        }
    }
}
#endif
