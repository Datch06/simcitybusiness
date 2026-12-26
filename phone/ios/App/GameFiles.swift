import Foundation
import WebKit

/// Serves the files of the folder "web" of the application to its page. Nothing comes from the network.
final class GameFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "game"

    private let root = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL
    private let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
        "json": "application/json; charset=utf-8", "webmanifest": "application/manifest+json", "svg": "image/svg+xml",
        "png": "image/png", "jpg": "image/jpeg", "webp": "image/webp",
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        let body = file.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: file) : nil
        let headers = [
            "Content-Type": types[file.pathExtension] ?? "text/plain; charset=utf-8",
            "Content-Length": String(body?.count ?? 0),
        ]
        task.didReceive(HTTPURLResponse(url: url, statusCode: body == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(body ?? Data())
        task.didFinish()
    }

    // Each answer is given whole in start: there is nothing to stop.
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
