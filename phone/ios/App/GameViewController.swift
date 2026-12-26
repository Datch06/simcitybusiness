import UIKit
import WebKit

/// A window on the page of the game, whose files are inside the application.
final class GameViewController: UIViewController {
    private var web: WKWebView!
    // What shows until the page is drawn: the icon and a wheel, then after a while a sentence and a button.
    private let waiting = UIView()
    private let wheel = UIActivityIndicatorView(style: .large)
    private let slow = UILabel()
    private let retry = UIButton(type: .system)
    private var late: DispatchWorkItem?
    private let started = Date()
    private var saving: [ObjectIdentifier: URL] = [:]
    private var tried = false
    // What the network may reach: '' when the application has no link.
    private let relay = Bundle.main.object(forInfoDictionaryKey: "GameRelay") as? String ?? ""
    // A code to show once the page can be loaded.
    private var secret: String?
    private var ready = false

    // The background of web/hud/style.css, light and dark.
    private let paper = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0x24 / 255, green: 0x1a / 255, blue: 0x14 / 255, alpha: 1)
            : UIColor(red: 0xe9 / 255, green: 0xd9 / 255, blue: 0xbf / 255, alpha: 1)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = paper
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(GameFiles(), forURLScheme: GameFiles.scheme)
        if !relay.isEmpty {
            configuration.userContentController.addScriptMessageHandler(Vault(), contentWorld: .page, name: "vault")
        }
        web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        // Clear of the notch and of the home bar.
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor),
            web.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
        ])
        #if DEBUG
        if let tried = UserDefaults.standard.string(forKey: "secret") { secret = tried }
        #endif
        buildWaiting()
        wait()
        closeNetwork()
    }

    private func buildWaiting() {
        let icon = UIImageView(image: UIImage(named: "Splash"))
        let words = Bundle.main.object(forInfoDictionaryKey: "GameWaiting") as? [String: [String: String]] ?? [:]
        let said = words[Bundle.main.preferredLocalizations.first ?? "en"] ?? words["en"] ?? [:]
        slow.text = said["slow"]
        slow.numberOfLines = 0
        slow.textAlignment = .center
        slow.font = .preferredFont(forTextStyle: .body)
        retry.setTitle(said["retry"], for: .normal)
        retry.titleLabel?.font = .preferredFont(forTextStyle: .headline)
        retry.addTarget(self, action: #selector(again), for: .touchUpInside)
        // Over the whole page, with the icon exactly where the launch screen put it: nothing moves between the two.
        let below = UIStackView(arrangedSubviews: [wheel, slow, retry])
        below.axis = .vertical
        below.alignment = .center
        below.spacing = 20
        waiting.backgroundColor = paper
        for part in [waiting, icon, below] { part.translatesAutoresizingMaskIntoConstraints = false }
        view.addSubview(waiting)
        waiting.addSubview(icon)
        waiting.addSubview(below)
        NSLayoutConstraint.activate([
            waiting.topAnchor.constraint(equalTo: view.topAnchor),
            waiting.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            waiting.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            waiting.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            icon.centerXAnchor.constraint(equalTo: waiting.centerXAnchor),
            icon.centerYAnchor.constraint(equalTo: waiting.centerYAnchor),
            below.topAnchor.constraint(equalTo: icon.bottomAnchor, constant: 20),
            below.centerXAnchor.constraint(equalTo: waiting.centerXAnchor),
            below.widthAnchor.constraint(lessThanOrEqualTo: waiting.widthAnchor, constant: -48),
        ])
    }

    private func wait() {
        late?.cancel()
        wheel.startAnimating()
        slow.isHidden = true
        retry.isHidden = true
        let work = DispatchWorkItem { [weak self] in
            self?.wheel.stopAnimating()
            self?.slow.isHidden = false
            self?.retry.isHidden = false
        }
        late = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 20, execute: work)
    }

    @objc private func again() {
        wait()
        if web.url == nil { load() } else { web.reload() }
    }

    // The page holds its main part before it is drawn: taken away then, this screen would leave bare paper. So it
    // stays until the pictures in view are read and two frames have gone by, five seconds at most.
    private static let drawn = """
        if (!document.querySelector('main')) return false;
        const shown = [...document.images].filter((image) => image.getClientRects().length);
        const painted = Promise.all(shown.map((image) => image.decode().catch(() => {})))
            .then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        await Promise.race([painted, new Promise((done) => setTimeout(done, 5000))]);
        return true;
        """

    private func look() {
        web.callAsyncJavaScript(Self.drawn, arguments: [:], in: nil, in: .page) { [weak self] result in
            guard let self = self, case .success(let value) = result, value as? Bool == true,
                  !self.waiting.isHidden else { return }
            self.late?.cancel()
            self.waiting.isHidden = true
            #if DEBUG
            let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            let text = "page after \(Int(Date().timeIntervalSince(self.started) * 1000)) ms\n"
            try? text.write(to: folder.appendingPathComponent("first.txt"), atomically: true, encoding: .utf8)
            #endif
        }
    }

    // Beside the policy of each page: nothing goes to the network but to the relay.
    private func closeNetwork() {
        var rules: [[String: Any]] = ["^https?:", "^wss?:"].map { ["trigger": ["url-filter": $0], "action": ["type": "block"]] }
        if !relay.isEmpty {
            let exact = relay.replacingOccurrences(of: ".", with: "\\.")
            rules.append(["trigger": ["url-filter": "^\(exact)/"], "action": ["type": "ignore-previous-rules"]])
        }
        let json = String(data: try! JSONSerialization.data(withJSONObject: rules), encoding: .utf8)!
        WKContentRuleListStore.default().compileContentRuleList(forIdentifier: "network", encodedContentRuleList: json) { list, error in
            if let list = list { self.web.configuration.userContentController.add(list) }
            if let error = error { NSLog("network rules: %@", error.localizedDescription) }
            self.ready = true
            self.load()
        }
    }

    private func load() {
        let page = secret.map { "remote/index.html#\($0)" } ?? (relay.isEmpty ? "index.html" : "home.html")
        secret = nil
        web.load(URLRequest(url: URL(string: "\(GameFiles.scheme)://app/\(page)")!))
    }

    // The code read by the camera: <scheme>://link#secret. The page asks before it links anything.
    func open(_ url: URL) {
        guard !relay.isEmpty, url.host == "link", let code = url.fragment,
              code.range(of: "^[A-Za-z0-9_-]{43}$", options: .regularExpression) != nil else { return }
        secret = code
        if ready { load() }
    }
}

extension GameViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        // A file the game hands over: a link to a Blob with a name.
        if action.shouldPerformDownload { return action.request.url?.scheme == "blob" ? .download : .cancel }
        guard let url = action.request.url else { return .cancel }
        // The game itself, and the pieces of work shown shut in a frame of their own.
        if url.scheme == GameFiles.scheme || url.scheme == "about" { return .allow }
        // A link to elsewhere goes to the browser of the player: only the web, only on a touch.
        if url.scheme == "https" && action.navigationType == .linkActivated { _ = await UIApplication.shared.open(url) }
        return .cancel
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    // The system took back the memory of the page: it starts again from what it kept.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        load()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        look()
        #if DEBUG
        guard !tried else { return }
        tried = true
        Trial.run(webView)
        #endif
    }
}

extension GameViewController: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String) async -> URL? {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        } catch {
            return nil
        }
        let file = folder.appendingPathComponent((suggestedFilename as NSString).lastPathComponent)
        saving[ObjectIdentifier(download)] = file
        return file
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = saving.removeValue(forKey: ObjectIdentifier(download)) else { return }
        // The player chooses where the file goes.
        present(UIDocumentPickerViewController(forExporting: [file], asCopy: true), animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        saving.removeValue(forKey: ObjectIdentifier(download))
        NSLog("saving: %@", error.localizedDescription)
    }
}
