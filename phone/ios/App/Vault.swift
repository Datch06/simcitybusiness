import Foundation
import Security
import WebKit

/// The keys of the phone link, in the keychain: readable when the phone is unlocked, never synced, never moved to
/// another phone.
final class Vault: NSObject, WKScriptMessageHandlerWithReply {
    private let item: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: Bundle.main.bundleIdentifier ?? "app",
        kSecAttrAccount as String: "phone-link",
    ]

    override init() {
        super.init()
        // The keychain outlives an application that is removed: a new installation starts linked to nothing.
        if !UserDefaults.standard.bool(forKey: "installed") {
            SecItemDelete(item as CFDictionary)
            UserDefaults.standard.set(true, forKey: "installed")
        }
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) async -> (Any?, String?) {
        // Only the page of the application itself.
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == GameFiles.scheme,
              let body = message.body as? [String: Any], let wanted = body["do"] as? String else { return (nil, "refused") }
        if wanted == "load" { return (load(), nil) }
        // false: the page says the link is not kept.
        return (save(body["value"] as? String ?? ""), nil)
    }

    private func load() -> String {
        var query = item
        query[kSecReturnData as String] = true
        var found: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &found) == errSecSuccess, let data = found as? Data else { return "" }
        return String(data: data, encoding: .utf8) ?? ""
    }

    private func save(_ text: String) -> Bool {
        let removed = SecItemDelete(item as CFDictionary)
        guard !text.isEmpty else { return removed == errSecSuccess || removed == errSecItemNotFound }
        var new = item
        new[kSecValueData as String] = Data(text.utf8)
        new[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        let status = SecItemAdd(new as CFDictionary, nil)
        if status != errSecSuccess { NSLog("vault: %d", status) }
        return status == errSecSuccess
    }
}
