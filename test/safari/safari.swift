// Checks in Safari's engine, which every iPhone browser uses, that vehicles and ships can be seen both while the view rests and while it moves.
// swift test/safari/safari.swift <url> [width height]
import Cocoa
import WebKit
let a = CommandLine.arguments, js = """
const wait = (ms) => new Promise((f) => setTimeout(f, ms)), log = []; if (!navigator.gpu) return 'FAIL this Safari has no WebGPU';
for (let k = 0; !(window.__city && __city.loader.remaining === 0); k++) { if (k > 800) return 'FAIL the map did not load'; await wait(50); }
const c = __city, r = c.r, go = (o) => { Object.assign(c.cam.goal, o); Object.assign(c.cam.cur, o); c.invalidate(); }; r.device.addEventListener('uncapturederror', (e) => log.push('FAIL ' + e.error.message.slice(0, 400)));
go({ x: 30150, y: 29550, dist: 160, yaw: .6, pitch: .3 }); c.loader.look(); await wait(300); while (c.loader.remaining) await wait(50);
document.getElementById('cars').click(); for (let k = 0; !(c.cars && c.cars.count); k++) { if (k > 300) return 'FAIL no traffic'; await wait(50); } await wait(2500);
const pixels = () => { const k = document.createElement('canvas'); k.width = 600; k.height = 400; const x = k.getContext('2d'); x.drawImage(r.canvas, 0, 0, 600, 400); return x.getImageData(0, 0, 600, 400).data; };
const seen = (draw, what) => { draw(); const on = pixels(); what.draw = () => {}; draw(); const off = pixels(); delete what.draw; let n = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 40) n++; return n; };
const say = (what, smooth, n) => log.push((n > 300 && r.smooth === smooth ? 'ok   ' : 'FAIL ') + what + ' cover ' + n + ' of 240000 pixels'), at = async (hour) => { const h = document.getElementById('hour'); h.value = hour; h.oninput(new Event('input')); await wait(1500); };
const both = async (when, name, what) => { say(when + ' at rest: ' + name, true, seen(() => r.animate(c.cam), what)); r.smooth = false; say(when + ' moving: ' + name, false, seen(() => r.render(c.cam), what)); r.smooth = true; c.invalidate(); await wait(300); };
for (const hour of [10, 21]) { await at(hour); await both(hour + ':00', 'vehicles', c.cars); }
document.getElementById('cars').click(); document.getElementById('ships').click(); for (let k = 0; !c.ships; k++) { if (k > 300) return 'FAIL no ships'; await wait(50); }
for (const hour of [10, 21]) {
  await at(hour); const s = c.ships.all.find((k) => k.m.kind < 4 && k.at.size === 1 && k.at.way > .8), look = async (x, y) => { go({ x, y, dist: 700, yaw: .6, pitch: .4 }); c.loader.look(); await wait(300); while (c.loader.remaining) await wait(50); await wait(2000); };
  await look(s.at.x, s.at.y); await both(hour + ':00', 'ships under way', c.ships);
  { r.render(c.cam); const rest = pixels(), moving = r.moving; r.moving = []; r.scenery.push(c.ships); r.render(c.cam); const afresh = pixels(); r.scenery.pop(); r.moving = moving; r.fresh = false; let n = 0; for (let i = 0; i < rest.length; i += 4) if (Math.abs(rest[i] - afresh[i]) + Math.abs(rest[i + 1] - afresh[i + 1]) + Math.abs(rest[i + 2] - afresh[i + 2]) > 40) n++; log.push((n < 60 ? 'ok   ' : 'FAIL ') + hour + ':00 ships look the same at rest as drawn afresh: ' + n + ' pixels differ'); }
  await look(5400, 27010); say(hour + ':00 at rest: ships in port', true, seen(() => r.render(c.cam), c.moored)); r.smooth = false; say(hour + ':00 moving: ships in port', false, seen(() => r.render(c.cam), c.moored)); r.smooth = true; c.invalidate(); await wait(300);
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
