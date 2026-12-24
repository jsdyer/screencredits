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
    assert '1 row' in get('#roll .badge').first.inner_text()
    get('#q').press('Enter')
    assert get('#summary').evaluate("e => document.activeElement === e")
    get('#roll summary').first.click()
    assert get('#roll a').first.get_attribute('href').endswith('.csv')
    get('#roll button').first.click()
    assert get('#back').is_visible()
    get('#back').click()
    if get('#samples .more').is_visible():
        get('#samples .more').click()
        assert get('#samples .sample').last.is_visible()
    get('#samples button').nth(1).click()
    assert '28 matching' in get('#summary').inner_text()
    get('#next').click()
    page.reload()
    get('#app').wait_for()
    assert 'Page 2' in get('#number').inner_text()
    get('#q').fill('absent-record-xyz99')
    assert 'No match' in get('#roll').inner_text()
    get('#reset').click()
    if get('#toggle').is_visible():
        get('#toggle').click()
    get('#list').select_option('0')
    assert '12,237' in get('#summary').inner_text()
    get('#q').fill('Degrassi')
    assert get('#roll article').count()>0
    assert 'INSTANT STAR' in get('#roll .also').first.inner_text()
    assert get('#roll .also').filter(has_text='INSTANT STAR').count() == 1
    assert '27 rows' in get('#roll .badge').first.inner_text()
    get('#roll .company-link').first.click()
    assert '27 rows' in get('#summary').inner_text()
    assert not get('#controls').is_visible()
    assert get('#periods b').all_text_contents() == ['27', '17', '10']
    get('#periods button').last.press('Enter')
    assert '10 rows' in get('#summary').inner_text()
    assert 'period=1' in page.url
    page.reload()
    get('#app').wait_for()
    assert get('#periods button').last.get_attribute('aria-pressed') == 'true'
    assert '10 rows' in get('#summary').inner_text()
    assert 'Since 2010' in get('#roll article').first.inner_text()
    get('#periods button').nth(1).click()
    assert '17 rows' in get('#summary').inner_text()
    assert 'period=0' in page.url
    get('#back').press('Enter')
    assert get('#list').input_value() == '0'
    assert get('#q').input_value() == 'Degrassi'
    previous = page.url
    get('#how').click()
    assert get('#method').evaluate("d => d.open")
    assert page.url == previous
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")


def exercise_quiz(page):
    get = page.locator
    previous = page.url
    get('#play').press('Enter')
    assert page.url.endswith('#round=degrassi')
    assert get('.prompt').evaluate("e => document.activeElement === e")
    page.keyboard.press('Tab')
    assert get('.choices button').first.evaluate("e => document.activeElement === e")
    page.keyboard.press('Enter')
    assert 'CORNER GAS' in get('.miss').inner_text()
    assert 'Score 0/' in get('.progress').inner_text()
    assert '2,848' in get('.ticket a').first.inner_text()
    assert '5,519' in get('.ticket a').last.inner_text()
    assert get('.ticket a').last.get_attribute('href').endswith('1995-2010.csv')
    assert get('.choices').count() == 0
    get('#quiz .company-link').click()
    assert '27 rows' in get('#summary').inner_text()
    assert 'q=' not in page.url
    get('#next').click()
    assert 'Page 2' in get('#number').inner_text()
    get('#back').click()
    assert 'CORNER GAS' in get('.miss').inner_text()
    get('#browse').click()
    assert page.url == previous
    get('#play').click()
    get('.quiz-actions .btn').click()
    assert page.url.endswith('#round=tugboat')
    for index, name in enumerate(['Life on the Internet', 'Canadian Death Race', '6teen',
                                  'Sons of Butcher', "Les Trésors d'Arthur"], 1):
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        get('.choices button').filter(has_text=name).press('Enter')
        assert 'Score ' + str(index) + '/' in get('.progress').inner_text()
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        if name == 'Sons of Butcher':
            assert 'Since 2010' in get('.ticket a').first.inner_text()
            assert '1995–2010' in get('.ticket a').last.inner_text()
        if index < 5:
            get('.quiz-actions .btn').press('Enter')
    assert 'Final score 5 out of 6' in get('.prompt').inner_text()
    get('.quiz-actions .btn').click()
    assert 'Score 0/' in get('.progress').inner_text()
    assert get('.choices button').count() == 3
    get('.choices button').nth(1).click()
    assert 'Score 1/' in get('.progress').inner_text()
    assert page.url.endswith('#round=degrassi')
    page.evaluate('''Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async url => { window.copiedQuestion = url } }
    })''')
    get('#quiz .billing button').click()
    assert page.evaluate('window.copiedQuestion') == page.url
    page.reload()
    get('#app').wait_for()
    assert get('#quiz').is_visible() and get('.choices button').count() == 3
    assert 'Score 0/' in get('.progress').inner_text()
    page.evaluate("location.hash='round=red-green'")
    get('.ticket').filter(has_text='The Red Green Story').wait_for()
    page.evaluate("location.hash='round=unknown&q=Degrassi&page=999&list=bogus'")
    get('#lookup').wait_for()
    assert get('#list').input_value() == ''
    assert get('#q').input_value() == 'Degrassi'
    assert get('#next').is_disabled()


def main():
    (ROOT / 'browser-checks').mkdir(exist_ok=True)
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'dist'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pl:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pl.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            for width in (320, 375, 390, 1280):
                errors = []
                page = browser.new_page(viewport={'width': width, 'height': 850})
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.route('**/assets/tool-metrics.js', lambda r: r.fulfill(body=''))
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                exercise(page)
                exercise_quiz(page)
                assert not errors, errors
                page.close()
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    main()
