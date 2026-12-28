// Checks in Safari's engine, which every iPhone browser uses, that vehicles can be seen both while the view rests and while it moves.
// swift test/safari.swift <url> [width height]
import Cocoa
import WebKit
let a = CommandLine.arguments, js = """
const wait = (ms) => new Promise((f) => setTimeout(f, ms)), log = []; if (!navigator.gpu) return 'FAIL this Safari has no WebGPU';
for (let k = 0; !(window.__city && __city.loader.remaining === 0); k++) { if (k > 800) return 'FAIL the map did not load'; await wait(50); }
const c = __city, r = c.r, go = (o) => { Object.assign(c.cam.goal, o); Object.assign(c.cam.cur, o); c.invalidate(); }; r.device.addEventListener('uncapturederror', (e) => log.push('FAIL ' + e.error.message.slice(0, 400)));
go({ x: 30150, y: 29550, dist: 160, yaw: .6, pitch: .3 }); c.loader.look(); await wait(300); while (c.loader.remaining) await wait(50);
document.getElementById('cars').click(); for (let k = 0; !(c.cars && c.cars.count); k++) { if (k > 300) return 'FAIL no traffic'; await wait(50); } await wait(2500);
const pixels = () => { const k = document.createElement('canvas'); k.width = 600; k.height = 400; const x = k.getContext('2d'); x.drawImage(r.canvas, 0, 0, 600, 400); return x.getImageData(0, 0, 600, 400).data; };
const seen = (draw) => { draw(); const on = pixels(), own = c.cars.draw; c.cars.draw = () => {}; draw(); const off = pixels(); delete c.cars.draw; let n = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 40) n++; return n; };
const say = (what, smooth, n) => log.push((n > 300 && r.smooth === smooth ? 'ok   ' : 'FAIL ') + what + ': vehicles cover ' + n + ' of 240000 pixels');
for (const hour of [10, 21]) {
  const h = document.getElementById('hour'); h.value = hour; h.oninput(new Event('input')); await wait(1500); say(hour + ':00 at rest', true, seen(() => r.animate(c.cam)));
  r.smooth = false; say(hour + ':00 moving', false, seen(() => r.render(c.cam))); r.smooth = true; c.invalidate(); await wait(300);
}
return log.join('\\n');
"""
class Page: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { w.evaluateJavaScript("window.__check = (async () => {" + js + "})().catch((e) => 'FAIL ' + e).then((s) => webkit.messageHandlers.done.postMessage(s)); 0") }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { print("FAIL the page crashed"); exit(1) }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { let s = "\(m.body)"; print(s); exit(s.contains("FAIL") ? 1 : 0) }
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let set = WKWebViewConfiguration(), page = Page(); set.websiteDataStore = .nonPersistent(); set.userContentController.add(page, name: "done")
let box = NSRect(x: 0, y: 0, width: a.count > 3 ? Double(a[2])! : 900, height: a.count > 3 ? Double(a[3])! : 600), window = NSWindow(contentRect: box, styleMask: [.borderless], backing: .buffered, defer: false), view = WKWebView(frame: box, configuration: set)
if view.responds(to: Selector(("_setWindowOcclusionDetectionEnabled:"))) { view.setValue(false, forKey: "windowOcclusionDetectionEnabled") }   // keep drawing behind other windows
view.navigationDelegate = page; window.contentView = view; window.orderBack(nil); view.load(URLRequest(url: URL(string: a[1])!))
DispatchQueue.main.asyncAfter(deadline: .now() + 90) { print("FAIL took too long"); exit(1) }
app.run()
