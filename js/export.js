// 사이트의 캐릭터·페르소나 프로필을 이미지(PNG)나 HTML 파일로 내려받는다 (로그인 상태에서만 버튼이 보인다)
// HTML 파일에는 프로필 편집기에서 다시 불러올 수 있도록 데이터도 같이 넣어 둔다.
import { getImage } from "./store.js?v=3";
import { esc, toast } from "./ui.js?v=3";
import { renderProfile, packProfile, fitImg } from "./profile.js?v=3";

const FONT = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css";
// 목록 카드·에셋 같은 사이트 전용 값은 빼고 프로필만 남긴다
const DROP = ["id", "order", "group", "assets", "assetGroups", "front", "frontPos", "thumb", "thumbPos", "cardNo", "frontSub", "frontMain",
  "gender", "role", "brief", "persona", "pairId", "pfac", "useProfile"];

// 서버에 있는 이미지(im_…)를 파일 안에 직접 넣는다
async function prep(c) {
  const d = structuredClone(c);
  DROP.forEach(k => delete d[k]);
  d.faction = c.persona ? (c.pfac || "none") : c.faction;
  const walk = async o => {
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === "string" && /^im_[a-z0-9]+$/.test(v)) o[k] = (await getImage(v)) || "";
      else if (v && typeof v === "object") await walk(v);
    }
  };
  await walk(d);
  return d;
}
function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const fileName = c => (c.name || c.num || "profile").replace(/[\\/:*?"<>|]/g, "_");

export async function exportProfile(c, kind, btn) {
  const label = btn?.textContent;
  // 화면에서 펼쳐 둔 도입부·Secret은 이미지에서도 펼친 채로
  const shown = btn?.closest(".file")?.querySelector(".pf");
  const openTrk = shown ? [...shown.querySelectorAll(".pf-trk")].map((t, i) => t.classList.contains("open") ? i : -1).filter(i => i >= 0) : [];
  const openSecret = !!shown?.querySelector(".pf-secret.open");
  if (btn) { btn.disabled = true; btn.textContent = "만드는 중…"; }
  try {
    const d = await prep(c);
    if (kind === "html") {
      const css = (await Promise.all(["css/base.css", "css/profile.css"].map(u => fetch(u).then(r => r.text())))).join("\n");
      const html = `<!doctype html><html lang="ko" data-theme="${document.documentElement.dataset.theme}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.name || d.num || "Profile")}</title>
<link rel="stylesheet" href="${FONT}"><style>${css}\nbody{background:var(--bg)}.pf{max-width:760px;margin:0 auto}</style></head>
<body data-faction="${esc(d.faction)}">${renderProfile(d, { static: true })}
<script type="application/json" id="afms-data">${packProfile(d).replace(/</g, "\\u003c")}</script></body></html>`;
      download(fileName(c) + ".html", new Blob([html], { type: "text/html" }));
    } else {
      if (!window.htmlToImage) throw new Error("html-to-image");
      // 화면 밖의 760px 폭 창(iframe)에 그린다. 휴대폰에서도 PC와 같은 배치로 찍히도록 (화면 폭에 따른 모바일 배치가 끼어들지 않게)
      const box = document.createElement("iframe");
      box.style.cssText = "position:fixed;left:-10000px;top:0;width:760px;height:1200px;border:0";
      const base = new URL(".", location.href).href;
      box.srcdoc = `<!doctype html><html lang="ko" data-theme="${document.documentElement.dataset.theme}"><head><meta charset="utf-8"><base href="${base}">
<link rel="stylesheet" href="${FONT}"><link rel="stylesheet" href="css/base.css"><link rel="stylesheet" href="css/profile.css">
<style>html,body{margin:0;background:var(--bg)}*{transition:none!important}</style></head><body data-faction="${esc(d.faction)}">${renderProfile(d, {})}</body></html>`;
      document.body.append(box);
      try {
        await new Promise(r => { box.onload = r; });
        const doc = box.contentDocument;
        const trks = doc.querySelectorAll(".pf-trk");
        openTrk.forEach(i => { const t = trks[i]; if (t) { t.classList.add("open"); const p = t.querySelector(".pf-plus"); if (p) p.textContent = "−"; } });
        if (openSecret) { const sc = doc.querySelector(".pf-secret"); if (sc) { sc.classList.add("open"); const p = sc.querySelector(".pf-plus"); if (p) p.textContent = "−"; } }
        await Promise.all([...doc.querySelectorAll("img")].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
        doc.querySelectorAll(".pf-main img").forEach(fitImg);
        await doc.fonts.ready;
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const node = doc.querySelector(".pf");
        const bg = getComputedStyle(node).getPropertyValue("--bg").trim();
        const url = await window.htmlToImage.toPng(node, { pixelRatio: 2, backgroundColor: bg });
        download(fileName(c) + ".png", await (await fetch(url)).blob());
      } finally { box.remove(); }
    }
  } catch (e) { console.error(e); toast(kind === "html" ? "HTML 파일을 만들지 못했습니다." : "이미지를 만들지 못했습니다."); }
  if (btn) { btn.disabled = false; btn.textContent = label; }
}
