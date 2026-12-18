#!/usr/bin/env swift
// Lightweight macOS system WKWebView smoke harness to verify Driving Empire Web
// loads cleanly in Apple's native WebKit engine (Safari/WKWebView).
import Cocoa
import WebKit

let targetURL = URL(string: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "http://127.0.0.1:4173")!

class SmokeDelegate: NSObject, WKNavigationDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) {
            webView.evaluateJavaScript("Boolean(window.__DEROB__ && document.querySelector('canvas'))") { res, err in
                if let ok = res as? Bool, ok {
                    print("WKWebView smoke check PASSED: Three.js canvas & __DEROB__ active!")
                    exit(0)
                } else {
                    fputs("WKWebView smoke check FAILED: \(String(describing: err))\n", stderr)
                    exit(1)
                }
            }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fputs("WKWebView navigation failed: \(error.localizedDescription)\n", stderr)
        exit(1)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fputs("WKWebView provisional navigation failed: \(error.localizedDescription)\n", stderr)
        exit(1)
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)

let config = WKWebViewConfiguration()
let webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: config)
let delegate = SmokeDelegate()
webView.navigationDelegate = delegate
webView.load(URLRequest(url: targetURL))

DispatchQueue.main.asyncAfter(deadline: .now() + 12.0) {
    fputs("WKWebView smoke check TIMED OUT\n", stderr)
    exit(2)
}

app.run()
