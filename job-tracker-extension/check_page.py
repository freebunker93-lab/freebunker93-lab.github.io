"""Serves the hub folder locally and checks the new landing page renders:
images load, no console errors, JSON-LD parses, desktop + mobile screenshots.
"""
import asyncio
import http.server
import json
import os
import socketserver
import threading
from playwright.async_api import async_playwright

HUB = "/workspace/work/hub"
OUT = "/workspace/work/hub/job-tracker-extension/shots"
PORT = 8791


def serve():
    os.chdir(HUB)
    handler = http.server.SimpleHTTPRequestHandler
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def main():
    os.makedirs(OUT, exist_ok=True)
    httpd = serve()
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(executable_path="/workspace/.browsers/chromium-1259/chrome-linux64/chrome", args=["--no-sandbox"])
            ctx = await browser.new_context(viewport={"width": 1280, "height": 900})
            pg = await ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            await pg.goto(f"http://127.0.0.1:{PORT}/job-tracker-extension/", wait_until="load")
            await pg.wait_for_timeout(1200)

            info = await pg.evaluate("""() => ({
                title: document.title,
                h1: document.querySelector('h1').textContent,
                imgs: [...document.images].map(i => ({src: i.getAttribute('src'), w: i.naturalWidth})),
                ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => {
                    try { return JSON.parse(s.textContent)['@type']; } catch(e) { return 'BAD'; }
                }),
                faq: document.querySelectorAll('.faq details').length,
                cards: document.querySelectorAll('.tool-card').length,
                cta: (document.querySelector('.cta-row a.btn') || {}).href,
                h2: [...document.querySelectorAll('h2')].map(n => n.textContent.trim())
            })""")
            print(json.dumps(info, ensure_ascii=False, indent=1))
            ok_imgs = all(i["w"] > 0 for i in info["imgs"])
            print("images ok:", ok_imgs, "| ld:", info["ld"], "| errors:", errs)

            await pg.screenshot(path=f"{OUT}/page-desktop-top.png")
            await pg.screenshot(path=f"{OUT}/page-desktop-full.png", full_page=True)
            await pg.set_viewport_size({"width": 390, "height": 844})
            await pg.wait_for_timeout(400)
            sw = await pg.evaluate("() => ({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth})")
            print("mobile width:", sw)
            await pg.screenshot(path=f"{OUT}/page-mobile-top.png")
            await pg.screenshot(path=f"{OUT}/page-mobile-full.png", full_page=True)
            await browser.close()
    finally:
        httpd.shutdown()


if __name__ == "__main__":
    asyncio.run(main())
