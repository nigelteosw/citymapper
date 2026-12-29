// Drives in Safari's engine, which every iPhone browser uses. swift test/safari/safaridrive.swift <url> [width height picture.png]
import Cocoa
import WebKit
let a = CommandLine.arguments, js = """
const wait = (ms) => new Promise((f) => setTimeout(f, ms)), log = []; if (!navigator.gpu) return 'FAIL this Safari has no WebGPU';
for (let k = 0; !(window.__city && __city.loader.remaining === 0); k++) { if (k > 800) return 'FAIL the map did not load'; await wait(50); }
const c = __city, r = c.r; r.device.addEventListener('uncapturederror', (e) => log.push('FAIL ' + e.error.message.slice(0, 400)));
const say = (what, ok, seen) => log.push((ok ? 'ok   ' : 'FAIL ') + what + ': ' + seen), key = (type, k) => dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
document.getElementById('drive').click(); for (let k = 0; !(c.drive && c.cars && c.cars.count); k++) { if (k > 500) return 'FAIL car mode did not start'; await wait(50); } await wait(2500);
const pixels = () => { const k = document.createElement('canvas'); k.width = 600; k.height = 400; const x = k.getContext('2d'); x.drawImage(r.canvas, 0, 0, 600, 400); return x.getImageData(0, 0, 600, 400).data; };
const seen = () => { r.render(c.cam); const on = pixels(), m = c.drive.mine; m.draw = () => {}; r.render(c.cam); const off = pixels(); delete m.draw; let n = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 40) n++; return n; };
for (let k = 0; k < 8; k++) { const out = seen(); c.drive.turnView(); await wait(150); const inn = seen(); c.drive.turnView(); await wait(100); say('vehicle ' + c.drive.car.kind + ' is drawn outside and inside', out > 3000 && inn > 3000, out + ', ' + inn + ' of 240000 pixels'); c.drive.choose(k + 1); await wait(250); }
const d = c.drive.car, x = d.x, y = d.y; let n = 0, go = true; const t0 = performance.now(), f = () => { n++; if (go) requestAnimationFrame(f); }; requestAnimationFrame(f); key('keydown', 'w'); await wait(4000); key('keyup', 'w'); go = false; const fps = n / (performance.now() - t0) * 1000;
say('it drives', Math.hypot(d.x - x, d.y - y) > 15, Math.round(Math.hypot(d.x - x, d.y - y)) + ' m, ' + fps.toFixed(0) + ' frames a second');
return log.join('\\n');
"""
class Page: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { w.evaluateJavaScript("window.__check = (async () => {" + js + "})().catch((e) => 'FAIL ' + e).then((s) => webkit.messageHandlers.done.postMessage(s)); 0") }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { print("FAIL the page crashed"); exit(1) }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
    let s = "\(m.body)", code: Int32 = s.contains("FAIL") ? 1 : 0; print(s); if a.count < 5 { exit(code) }
    view.takeSnapshot(with: nil) { i, _ in if let t = i?.tiffRepresentation, let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: a[4])) }; exit(code) }
  }
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let set = WKWebViewConfiguration(), page = Page(); set.websiteDataStore = .nonPersistent(); set.userContentController.add(page, name: "done")
let box = NSRect(x: 0, y: 0, width: a.count > 3 ? Double(a[2])! : 900, height: a.count > 3 ? Double(a[3])! : 600), window = NSWindow(contentRect: box, styleMask: [.borderless], backing: .buffered, defer: false), view = WKWebView(frame: box, configuration: set)
if view.responds(to: Selector(("_setWindowOcclusionDetectionEnabled:"))) { view.setValue(false, forKey: "windowOcclusionDetectionEnabled") }   // keep drawing behind other windows
view.navigationDelegate = page; window.contentView = view; window.orderBack(nil); view.load(URLRequest(url: URL(string: a[1])!))
DispatchQueue.main.asyncAfter(deadline: .now() + 90) { print("FAIL took too long"); exit(1) }
app.run()
