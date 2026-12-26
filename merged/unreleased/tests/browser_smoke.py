"""Exercise local XLSX opt-in, opening, replacement and deletion without a CMF file."""
import io
import sys
from urllib.parse import urlsplit
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
import threading
from zipfile import ZipFile, ZIP_DEFLATED
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def workbook():
    data = io.BytesIO()
    with ZipFile(data, 'w', ZIP_DEFLATED) as z:
        z.writestr('xl/workbook.xml', '<workbook xmlns:r="urn:rel"><sheets><sheet r:id="rId1"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>')
        body = ''
        for i, row in enumerate([['Name','Extra','Season'],['Test project','private extra','2021'],['Another title','','2022']],1):
            body += '<row>'+''.join(f'<c r="{col}{i}" t="inlineStr"><is><t>{v}</t></is></c>' for col,v in zip('ABC',row))+'</row>'
        z.writestr('xl/worksheets/sheet1.xml', '<worksheet><sheetData>'+body+'</sheetData></worksheet>')
    return dict(name='tiny.xlsx',mimeType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer=data.getvalue())


def check(p, url, live=False):
    errors, outgoing = [], []
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('request',lambda r: outgoing.append((r.method,r.url)))
    p.route('**/assets/tool-metrics.js*',lambda r:r.fulfill(body='',content_type='application/javascript'))
    p.goto(url+'#example',wait_until='domcontentloaded')
    expect(p.locator('#result-count')).to_have_text('6 matching rows')
    p.fill('#query','Fogbound')
    expect(p.locator('#result-count')).to_have_text('2 matching rows')
    assert p.locator('#cards a').count()==0
    p.locator('#cards h3 button').first.click()
    expect(p.locator('#credits')).to_be_hidden()
    p.click('#record form button')
    expect(p.locator('#remember')).to_be_hidden()
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    p.reload()
    expect(p.locator('#welcome')).to_be_visible()
    assert p.evaluate('indexedDB.databases().then(rows=>rows.length)')==0
    p.set_input_files('#file',workbook())
    p.select_option('#map-title','0')
    p.select_option('#map-year','2')
    p.click('#mapping-form [type=submit]')
    expect(p.locator('#result-count')).to_have_text('2 matching rows')
    p.fill('#query','private extra')
    expect(p.locator('#result-count')).to_have_text('1 matching row')
    p.locator('#cards [data-pin]').first.click()
    assert p.evaluate('indexedDB.databases().then(rows=>rows.length)')==0
    p.click('#remember')
    expect(p.locator('#saved-info')).to_contain_text('tiny.xlsx')
    p.reload()
    expect(p.locator('#search-heading')).to_have_text('Search saved columns')
    expect(p.locator('#query')).to_have_value('')
    expect(p.locator('#queue li')).to_have_count(0)
    expect(p.locator('#result-count')).to_have_text('2 matching rows')
    p.fill('#query','private extra')
    expect(p.locator('#result-count')).to_have_text('0 matching rows')
    p.fill('#query','')
    p.select_option('#filter-year','2021')
    expect(p.locator('#result-count')).to_have_text('1 matching row')
    p.click('#change-mapping')
    expect(p.locator('#map-year')).to_have_value('1')
    p.click('#cancel-mapping')
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    p.click('#example')
    p.reload()
    expect(p.locator('#saved-info')).to_contain_text('tiny.xlsx')
    expect(p.locator('#search-heading')).to_have_text('Search saved columns')
    p.set_input_files('#file',dict(name='fresh.csv',mimeType='text/csv',buffer=b'Title,Year\nNew title,2026\n'))
    expect(p.locator('#file-info')).to_contain_text('fresh.csv')
    expect(p.locator('#saved-info')).to_contain_text('tiny.xlsx')
    p.click('#remember')
    expect(p.locator('#saved-info')).to_contain_text('fresh.csv')
    p.click('#clear-file')
    p.click('#reopen')
    expect(p.locator('#cards')).to_contain_text('New title')
    p.click('#forget')
    expect(p.locator('#saved-copy')).to_be_hidden()
    p.reload()
    expect(p.locator('#welcome')).to_be_visible()
    expect(p.locator('#explorer')).to_be_hidden()
    p.set_input_files('#file',dict(name='older.xls',mimeType='application/vnd.ms-excel',buffer=b'old workbook'))
    expect(p.locator('#load-note')).to_contain_text('Save As')
    check_credits(p, url)
    assert not errors, errors
    assert all(m == 'GET' and urlsplit(u).netloc == urlsplit(url).netloc
               and all(value not in u.lower() for value in ('private', 'tiny.xlsx', 'epitome', 'instant', 'zmock'))
               for m, u in outgoing), outgoing
    if live:
        return
    p.add_init_script("Object.defineProperty(window,'indexedDB',{get(){throw Error('blocked')}})")
    p.reload()
    expect(p.locator('#storage-note')).to_contain_text('Could not access')
    p.set_input_files('#file',dict(name='test.csv',mimeType='text/csv',buffer=b'Title,Year\nNew title,2026\n'))
    p.click('#remember')
    expect(p.locator('#save-result')).to_contain_text('Could not save')
    expect(p.locator('#cards')).to_contain_text('New title')


def check_credits(p, url):
    p.set_input_files('#file', dict(name='private.csv', mimeType='text/csv',
        buffer=b'Title,Applicant,Extra\nInstant Star (I),Epitome Pictures Inc.,private notes\nZMock title,ZMock company,extra\n'))
    expect(p.locator('#cards h3 button')).to_have_count(2)
    p.locator('#cards h3 button').first.click()
    expect(p.locator('#credits')).to_be_visible()
    expect(p.locator('#credit-results')).to_be_empty()
    p.click('#compare')
    results = p.locator('#credit-results')
    expect(results).to_contain_text('Applicant matches 27', timeout=15000)
    first = results.locator('li').first
    expect(first).to_contain_text('Title and applicant')
    expect(first).to_contain_text('5,519')
    assert first.locator('a').get_attribute('href').endswith('1995-2010.csv')
    expect(results.locator('li')).to_have_count(6)
    results.locator('button').click()
    expect(results.locator('li')).to_have_count(12)
    assert p.evaluate('document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth')
    p.click('#record form button')
    p.locator('#cards h3 button').last.click()
    p.click('#compare')
    expect(results).to_contain_text('No matching entries')
    assert p.url == url
    assert not any('zmock' in href.lower() for href in p.locator('a').evaluate_all('nodes=>nodes.map(a=>a.href)'))
    p.click('#record form button')
    p.click('#clear-file')
    expect(p.locator('#credit-results')).to_be_empty()
    expect(p.locator('#record-actions')).to_be_empty()


if __name__=='__main__':
    standalone = '--standalone' in sys.argv
    directory = ROOT / 'dist' if standalone else ROOT.parents[1] / 'dist'
    route = '' if standalone else 'unreleased/'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(directory)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as w:
            browser=w.chromium.launch()
            for width in [320,1250]:
                page=browser.new_page(viewport={'width':width,'height':840})
                check(page,f'http://127.0.0.1:{server.server_port}/{route}')
                page.close()
            browser.close()
    finally:
        server.shutdown()
