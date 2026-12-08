/* DemoEarth 访问统计 —— 1.1 KB，异步、无界面、不阻塞渲染
 * 每个页面加载上报一次：路径 / 来源 / 标题 / 匿名访客 ID（localStorage，不含个人信息）
 * 失败静默，不影响任何交互。 */
(function () {
  try {
    if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
    var ua = navigator.userAgent || "";
    if (/(bot|crawl|spider|slurp|headless|phantom|python-requests|curl\/|wget\/|httpclient|gptbot|claudebot|perplexity|bingbot|yandex|baidu)/i.test(ua)) return;

    var KEY = "de_vid", vid = "";
    try { vid = localStorage.getItem(KEY) || ""; } catch (e) {}
    if (!vid) {
      vid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem(KEY, vid); } catch (e) {}
    }

    var payload = JSON.stringify({
      p: location.pathname,
      r: document.referrer || "",
      t: document.title || "",
      v: vid,
      w: window.innerWidth || 0,
      l: navigator.language || ""
    });

    var url = "/api/track";
    if (navigator.sendBeacon) {
      try {
        if (navigator.sendBeacon(url, new Blob([payload], { type: "application/json" }))) return;
      } catch (e) {}
    }
    if (window.fetch) {
      fetch(url, {
        method: "POST",
        body: payload,
        keepalive: true,
        headers: { "Content-Type": "application/json" }
      }).catch(function () {});
    }
  } catch (e) {}
})();
