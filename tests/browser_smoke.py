"""Check the actual static site at phone and desktop widths."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def exercise(page):
    get = page.locator
    page.set_default_timeout(6500)
    get('#app').wait_for()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.screenshot(path=ROOT / 'browser-checks' / f"{page.viewport_size['width']}.png")
    assert '7 matching' in get('#summary').inner_text()
    assert 'Not A Real Company Productions Inc.' in get('#roll article').first.inner_text()
    get('#roll summary').first.click()
    assert get('#roll a').first.get_attribute('href').endswith('.csv')
    get('#roll button').first.click()
    assert get('#back').is_visible()
    get('#back').click()
    get('#samples button').nth(1).click()
    assert '28 matching' in get('#summary').inner_text()
    get('#next').click()
    page.reload()
    get('#app').wait_for()
    assert 'Page 2' in get('#number').inner_text()
    get('#q').fill('absent-record-xyz99')
    assert 'No match' in get('#roll').inner_text()
    get('#reset').click()
    get('#list').select_option('0')
    assert '12,237' in get('#summary').inner_text()
    get('#q').fill('Degrassi')
    assert get('#roll article').count()>0
    previous = page.url
    get('#how').click()
    assert get('#method').evaluate("d => d.open")
    assert page.url == previous
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")


def main():
    (ROOT / 'browser-checks').mkdir(exist_ok=True)
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'dist'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pl:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pl.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            for width in (375, 1280):
                errors = []
                page = browser.new_page(viewport={'width': width, 'height': 850})
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.route('**/assets/tool-metrics.js', lambda r: r.fulfill(body=''))
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                exercise(page)
                assert not errors, errors
                page.close()
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    main()
