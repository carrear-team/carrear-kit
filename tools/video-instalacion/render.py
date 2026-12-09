import html, re, sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from scenes import L, T, CHECK, ACCESS, INSTALLER_MSG, ORDER, MKT, PLUGIN

PUB = os.environ.get("PUB", os.path.abspath(os.path.join(os.path.dirname(__file__), "../../conector/public")))
OUT = os.environ.get("OUT", "frames")
e = html.escape

CSS = f"""
@font-face{{font-family:Manrope;font-weight:600;src:url(file://{PUB}/fonts/manrope-latin-600-normal.woff2)}}
@font-face{{font-family:Manrope;font-weight:700;src:url(file://{PUB}/fonts/manrope-latin-700-normal.woff2)}}
@font-face{{font-family:Manrope;font-weight:800;src:url(file://{PUB}/fonts/manrope-latin-800-normal.woff2)}}
@font-face{{font-family:Inst;font-weight:400;src:url(file://{PUB}/fonts/instrument-sans-latin-400-normal.woff2)}}
@font-face{{font-family:Inst;font-weight:600;src:url(file://{PUB}/fonts/instrument-sans-latin-600-normal.woff2)}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{width:1920px;height:1080px;background:#edf0f7;font-family:Inst,sans-serif;color:#121a3d;position:relative;overflow:hidden}}
.head{{position:absolute;left:90px;top:56px;display:flex;align-items:center;gap:22px}}
.chip{{background:#f2a93b;color:#2a1a02;font:800 26px Manrope;padding:8px 20px;border-radius:30px}}
.title{{font:800 52px Manrope;letter-spacing:-.5px}}
.count{{position:absolute;right:90px;top:66px;font:700 24px Manrope;color:#737c9f}}
.stage{{position:absolute;left:90px;right:90px;top:150px;height:690px;background:#fff;border-radius:28px;box-shadow:0 10px 40px rgba(18,26,61,.10);overflow:hidden}}
.band{{position:absolute;left:90px;right:90px;bottom:60px;min-height:120px;background:#121a3d;color:#fff;border-radius:22px;padding:30px 44px;font:600 34px/1.35 Inst;display:flex;align-items:center}}
.band b{{color:#f2a93b;font-weight:600}}
.side{{position:absolute;left:0;top:0;bottom:0;width:330px;background:#f7f8fb;border-right:1px solid #d3d9ea;padding:34px 26px;font-size:25px}}
.side .logo{{font:700 32px Manrope;margin-bottom:28px}}
.side div.it{{padding:12px 16px;border-radius:12px;margin-bottom:4px;color:#4a5378}}
.side div.it.on{{background:#e2e6f2;color:#121a3d;font-weight:600}}
.main{{position:absolute;left:330px;top:0;right:0;bottom:0;padding:40px 50px}}
.h1{{font:700 40px Manrope;margin-bottom:26px}}
.hl{{outline:5px solid #f2a93b;outline-offset:4px;border-radius:12px;position:relative}}
.hl::after{{content:"";position:absolute;right:-46px;top:50%;margin-top:-16px;border:16px solid transparent;border-right:24px solid #f2a93b}}
.hl.left::after{{right:auto;left:-50px;border-right:16px solid transparent;border-left:24px solid #f2a93b}}
.btn{{display:inline-block;background:#121a3d;color:#fff;font:600 24px Inst;padding:12px 24px;border-radius:12px}}
.btn.q{{background:#eef0f5;color:#121a3d}}
.btn.am{{background:#f2a93b;color:#2a1a02}}
.row{{display:flex;align-items:center;justify-content:space-between;padding:20px 6px;border-bottom:1px solid #e5e8f0;font-size:25px}}
.row small{{display:block;color:#737c9f;font-size:20px;margin-top:4px}}
.sec{{font:700 26px Manrope;margin:26px 0 8px;display:flex;justify-content:space-between}}
.menu{{position:absolute;right:50px;top:110px;width:560px;background:#fff;border:1px solid #d3d9ea;border-radius:18px;box-shadow:0 14px 40px rgba(0,0,0,.14);padding:12px;font-size:24px}}
.menu div{{padding:13px 18px;border-radius:10px}}
.menu hr{{border:0;border-top:1px solid #e5e8f0;margin:6px 0}}
.dim{{position:absolute;inset:0;background:rgba(18,26,61,.35)}}
.dlg{{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:900px;background:#fff;border-radius:24px;padding:40px;box-shadow:0 20px 60px rgba(0,0,0,.25)}}
.dlg h3{{font:700 34px Manrope;margin-bottom:26px}}
.opt{{background:#f5f6fa;border-radius:16px;padding:22px 26px;margin-bottom:16px;font-size:26px;font-weight:600}}
.opt small{{display:block;font-weight:400;color:#737c9f;font-size:21px;margin-top:6px}}
.field{{border:2px solid #d3d9ea;border-radius:12px;padding:16px 20px;font:600 28px monospace;margin:10px 0}}
.tog{{display:inline-block;width:70px;height:38px;border-radius:20px;background:#3f9a74;position:relative;vertical-align:middle}}
.tog::after{{content:"";position:absolute;right:4px;top:4px;width:30px;height:30px;border-radius:50%;background:#fff}}
.check{{display:flex;gap:18px;align-items:flex-start;background:#f7f8fb;border-radius:14px;padding:20px 26px;margin-bottom:14px;font-size:28px}}
.check i{{flex:none;width:38px;height:38px;border-radius:10px;background:#3f9a74;color:#fff;font:800 26px Manrope;display:flex;align-items:center;justify-content:center;font-style:normal}}
.avs{{display:flex}} .avs img{{width:130px;height:130px;border-radius:50%;border:6px solid #f2a93b;margin-right:-18px;object-fit:cover;background:#fff}}
.chat{{position:absolute;left:330px;right:0;bottom:0;top:0;padding:50px 80px}}
.bub{{background:#f5f6fa;border-radius:18px;padding:24px 28px;font-size:26px;line-height:1.4;margin:0 0 20px;max-width:1100px}}
.bub.me{{margin-left:auto;background:#e2e6f2;max-width:420px;text-align:right}}
.input{{position:absolute;left:80px;right:80px;bottom:50px;border:2px solid #d3d9ea;border-radius:20px;padding:26px 30px;font-size:30px;font-weight:600}}
"""

def band(lang, key):
    lab = L[lang]
    txt = e(T[lang][key][2])
    txt = re.sub(r"\{(\w+)\}", lambda m: f"<b>{e(lab[m.group(1)])}</b>", txt)
    txt = txt.replace(e(MKT), f"<b>{e(MKT)}</b>")
    return txt

def side(lab, on=None, hl=None):
    items = [("new", "+ "), ("search", ""), ("projects", ""), ("artifacts", ""), ("tasks", ""), ("plugins", "")]
    out = '<div class="side"><div class="logo">Claude</div>'
    for k, p in items:
        c = "it" + (" on" if k == on else "") + (" hl" if k == hl else "")
        out += f'<div class="{c}">{e(p + lab[k])}</div>'
    return out + "</div>"

def plugins_page(lab, add_hl=False, installed=False, finish_hl=False, tab=None):
    tabs = "".join(f'<span class="btn {"q" if t != (tab or "all") else ""}" style="margin-right:8px;padding:8px 18px;font-size:21px{";outline:5px solid #f2a93b;outline-offset:3px" if tab=="connectors" and t=="connectors" else ""}">{e(lab[t])}</span>' for t in ("all", "connectors", "skills"))
    add = f'<span class="btn {"hl" if add_hl else ""}" style="position:absolute;right:50px;top:40px">{e(lab["add"])} ▾</span>'
    rows = ""
    if tab == "connectors":
        for n in ["Gmail", "Google Drive", "Google Calendar", "Google Docs", "Google Sheets"]:
            rows += f'<div class="row">{n}<span class="btn am" style="font-size:21px;padding:8px 18px">{e(lab["connect"])}</span></div>'
    else:
        rows += f'<div class="sec">{e(lab["your_plugins"])}<span style="font:600 22px Inst;color:#4a5378">{e(lab["see_all"])} →</span></div>'
        if installed:
            fb = f'<span class="btn am {"hl left" if finish_hl else ""}" style="font-size:21px;padding:8px 18px">{e(lab["finish"])}</span>'
            rows += f'<div class="row"><div>{PLUGIN}<small>{e(lab["connectors_and_skills"])}</small></div>{fb}</div>'
        rows += f'<div class="row"><div>Gmail<small>Google</small></div><span>⋯</span></div>'
        rows += f'<div class="sec">{e(lab["from_mkts"])}<span style="font:600 22px Inst;color:#4a5378">{e(lab["see_all"])} →</span></div>'
        rows += f'<div class="row" style="color:#737c9f">…</div>'
    return f'<div class="main"><div class="h1">{e(lab["plugins"])}</div>{add}<div style="margin-bottom:10px">{tabs}</div>{rows}</div>'

def mock(lang, key):
    lab = L[lang]
    if key == "intro":
        imgs = "".join(f'<img src="file://{PUB}/img/{n}.jpg">' for n in ["claire", "leo", "helena", "nina", "marco", "maya", "ravi"])
        return f'<div style="padding:110px 120px"><div class="avs">{imgs}</div><div style="font:800 84px/1.05 Manrope;margin-top:60px;max-width:1500px">{e(T[lang][key][1]).replace("My CarrEar","My&nbsp;CarrEar")}</div><div style="font-size:34px;color:#4a5378;margin-top:24px">≈ 10 min · 3 {dict(en="steps",es="pasos",fr="étapes")[lang]}</div></div>'
    if key == "check":
        return '<div style="padding:50px 70px">' + "".join(f'<div class="check"><i>✓</i><div><b>{e(a)}</b> {e(b)}</div></div>' for a, b in CHECK[lang]) + "</div>"
    if key == "access":
        a, b, c = ACCESS[lang]
        return f'<div style="padding:80px 90px"><div style="font:800 50px Manrope">{e(a)}</div><div style="font-size:28px;color:#737c9f;margin:18px 0 40px">{e(b)}</div><span class="btn am hl">{e(c)}</span><div style="margin-top:60px;font-size:26px;color:#4a5378">{e(MKT)}</div></div>'
    if key == "lang":
        rows = "".join(f'<div class="row" style="font-size:30px"><b style="width:120px">{x.upper()}</b><span>{e(L[x]["plugins"])} › {e(L[x]["add"])} › {e(L[x]["addmkt"])}</span></div>' for x in ("en", "es", "fr"))
        return f'<div style="padding:90px 110px">{rows}</div>'
    if key == "s1_side":
        return side(lab, hl="plugins") + plugins_page(lab)
    if key == "s1_menu":
        m = f'<div class="menu"><div>{e(lab["import_"])}</div><div>{e(lab["custom"])}</div><hr><div>{e(lab["create"])}</div><hr><div class="hl left" style="font-weight:600">{e(lab["addmkt"])}</div><div>{e(lab["managemkt"])}</div></div>'
        return side(lab, on="plugins") + plugins_page(lab) + m
    if key in ("s1_repo", "s1_url"):
        if key == "s1_repo":
            body = f'<div class="opt">{e(lab["browse_src"])}<small>{e(lab["browse_src_d"])}</small></div><div class="opt hl">{e(lab["from_repo"])}<small>{e(lab["from_repo_d"])}</small></div>'
        else:
            body = f'<div style="font-size:24px;font-weight:600">{e(lab["url"])}</div><div class="field hl">{e(MKT)}</div><div style="font-size:21px;color:#737c9f">{e(lab["url_hint"])}</div><div style="text-align:right;margin-top:30px"><span class="btn q">{e(lab["cancel"])}</span> <span class="btn hl">{e(lab["sync"])}</span></div>'
        return side(lab, on="plugins") + plugins_page(lab) + f'<div class="dim"></div><div class="dlg"><h3>{e(lab["addmkt"])}</h3>{body}</div>'
    if key == "s1_install":
        return side(lab, on="plugins") + f'<div class="main"><div style="color:#737c9f;font-size:24px">← {e(lab["plugins"])}</div><div class="h1" style="margin-top:18px">{PLUGIN} <span style="font-size:22px;color:#737c9f">· carrear-kit</span></div><span class="btn hl" style="position:absolute;right:90px;top:60px">{e(lab["add"])}</span><div style="font-size:26px;color:#4a5378;max-width:1000px">{e(lab["plugin_desc"])}</div><div class="sec">{e(lab["connectors"])}</div><div class="row">carrear<span style="color:#737c9f">mycarrear.com</span></div><div class="sec">{e(lab["skills"])}</div><div class="row">carrear-instalar</div><div class="row">carrear-claire</div></div>'
    if key == "s1_auto":
        d = f'<div class="dim"></div><div class="dlg"><h3>{e(lab["managemkt"])}</h3><div class="row"><div>carrear-kit<small>github.com/{e(MKT)}</small></div><span style="font-size:30px">⋯</span></div><div class="menu" style="position:relative;right:auto;top:auto;margin:16px 0 0 auto;width:600px"><div>{e(lab["check_upd"])}</div><div class="hl left" style="display:flex;justify-content:space-between;align-items:center">{e(lab["sync_auto"])} <span class="tog"></span></div></div></div>'
        return side(lab, on="plugins") + plugins_page(lab) + d
    if key == "s2_finish":
        return side(lab, on="plugins") + plugins_page(lab, installed=True, finish_hl=True)
    if key == "s2_google":
        return f'<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:820px;border:1px solid #d3d9ea;border-radius:22px;padding:44px"><div style="color:#737c9f;font-size:22px">G · {e(lab["google_s"])}</div><div style="font:700 34px Manrope;margin:18px 0 10px">{e(lab["google_t"])}</div><div style="font-size:24px;color:#4a5378">m...@gmail.com</div><div style="text-align:right;margin-top:40px"><span class="btn q">{e(lab["cancel"])}</span> <span class="btn hl" style="background:#3d6fe8">{e(lab["allow"])}</span></div></div>'
    if key == "s2_conn":
        return side(lab, on="plugins") + plugins_page(lab, installed=True, tab="connectors")
    if key == "s2_perm":
        return f'<div style="padding:110px 140px;font-size:34px;line-height:1.5"><div class="check"><i>✓</i><div>Gmail · Google Drive · Google Calendar · Google Docs · Google Sheets</div></div><div class="check" style="background:#fff7e8"><i style="background:#f2a93b">!</i><div>{e(T[lang][key][2])}</div></div></div>'
    if key == "s3_proj":
        return side(lab, hl="projects") + f'<div class="main"><div class="h1">{e(lab["projects"])}</div><span class="btn hl" style="position:absolute;right:90px;top:40px">+ {e(lab["new_project"])}</span><div class="field" style="font-family:Inst;margin-top:40px;width:700px">Digital Brain</div></div>'
    if key in ("s3_chat", "done"):
        s = side(lab, on="projects")
        if key == "s3_chat":
            return s + f'<div class="chat"><div class="h1">Digital Brain</div><div class="input hl">{e(lab["installer"])}</div></div>'
        a, b = INSTALLER_MSG[lang]
        return s + f'<div class="chat"><div class="h1">Digital Brain</div><div class="bub me">{e(lab["installer"])}</div><div class="bub">{e(a)}</div><div class="bub" style="border:3px solid #3f9a74">{e(b)}</div></div>'
    return ""

def page(lang, key, idx, total):
    chip, title, _ = T[lang][key]
    head = "" if key == "intro" else f'<div class="head">{f"<span class=chip>{e(L[lang][chip])}</span>" if chip else ""}<span class="title">{e(title)}</span></div><div class="count">{idx}/{total}</div>'
    stage_style = ' style="top:60px;height:780px"' if key == "intro" else ""
    return f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{head}<div class="stage"{stage_style}>{mock(lang, key)}</div><div class="band"><div>{band(lang, key)}</div></div></body></html>'

if __name__ == "__main__":
    langs = sys.argv[1:] or ["en", "es", "fr"]
    with sync_playwright() as p:
        b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--allow-file-access-from-files"])
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        for lang in langs:
            os.makedirs(f"{OUT}/{lang}", exist_ok=True)
            for i, k in enumerate(ORDER):
                f = f"{OUT}/{lang}/{i:02d}_{k}.html"
                open(f, "w").write(page(lang, k, i, len(ORDER) - 1))
                pg.goto("file://" + f); pg.wait_for_timeout(250)
                pg.screenshot(path=f"{OUT}/{lang}/{i:02d}_{k}.png")
        b.close()
