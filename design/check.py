"""Vérification et captures locales des maquettes Relais."""
import json
import os
import re
from pathlib import Path

import yaml
from PIL import Image
from playwright.sync_api import sync_playwright
from tokens import folder, generate

root = folder.parent
data = json.loads((folder/'tokens.json').read_text())
assert generate(data) == (folder/'tokens.css').read_text()
for sheet in [root/'ui.css', folder/'lot2.css', *(folder/(s+'.css') for s in data['breakpoints'])]:
    css = sheet.read_text()
    for threshold in data['breakpoints'].values():
        css = css.replace(f'@media (max-width:{threshold})', '')
    assert not re.search(r'#[a-fA-F0-9]{3,8}\b|\d+(?:px|em|rem|vw|vh|ch|%)|(?:rgb|hsl)a?\(', css), sheet
    if sheet.name == 'lot2.css':
        assert not re.search(r'calc\([^;{}]*[*/]\s*\.?\d', css), sheet
    assert set(re.findall(r'var\(--([\w-]+)', css)) <= set(data['base']) | set(data['light'])
fonts = [root/'fonts'/face['file'] for face in data['fonts']]
size = sum(f.stat().st_size for f in fonts)
print('WOFF2', size)
assert len(fonts) == 3 and size <= 120000
jobs = yaml.safe_load((folder/'pipeline.yml').read_text())
ids = ('lint','tests','gitleaks','trivy','build','container-image','deploy')
assert [jobs[j]['stage'] for j in ids] == ['verify']*2+['security']*2+['build','image','deploy']


def lum(h):
    rgb = [int(h[i:i+2],16)/255 for i in [1,3,5]]
    return sum(k*(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for k,v in zip([.2126,.7152,.0722],rgb))


def contrast(mode):
    c = data[mode].copy()
    c['focus'] = c[data['base']['focus'][6:-1]]
    for key in ['text','muted','accent','focus','danger','warning','on-accent']:
        surfaces = ['accent','hover'] if key=='on-accent' else ['bg','panel','tint']
        if key in ['danger','warning']:
            surfaces.append(key+'-tint')
        if key == 'text':
            surfaces += ['danger-tint','warning-tint']
        ratios = []
        for surface in surfaces:
            a,b = sorted([lum(c[key]),lum(c[surface])])
            ratios.append((b+.05)/(a+.05))
        print(mode,key,*[round(x,2) for x in ratios])
        assert min(ratios) >= (3 if key=='focus' else 4.5)


def controls(p):
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), p.url
    bad = p.locator('a,button,input,summary,select,textarea').evaluate_all('''els=>els.filter(e=>e.getClientRects().length &&
        (e.offsetWidth<44 || e.offsetHeight<44)).map(e=>e.outerHTML)''')
    assert not bad, bad


def keyboard(p,count):
    nodes = p.locator('.node')
    assert nodes.count()==count
    assert nodes.evaluate_all('''els=>els.every(e=>[...e.children].every(t=>
        parseFloat(getComputedStyle(t).fontSize)>=12 && t.scrollWidth<=t.clientWidth+1 &&
        e.getBoundingClientRect().right-t.getBoundingClientRect().right>=12))'''),p.url
    seen = 0
    for _ in range(50):
        p.keyboard.press('Tab')
        assert p.evaluate('getComputedStyle(document.activeElement).outlineWidth')=='3px',p.url
        if p.locator('.node:focus').count():
            p.keyboard.press('Enter')
            assert nodes.nth(seen).get_attribute('aria-pressed')=='true'
            assert nodes.nth(seen).get_attribute('data-blocks') in p.locator('#blocs').inner_text()
            seen += 1
            if seen==count:
                return
    raise AssertionError((seen,count))


def capture(p,slug,mode,w,h):
    out = root/'captures'/f'relais-{slug}-{mode}-{w}.png'
    full = slug=='etats'
    p.screenshot(path=out,full_page=full)
    width,height = Image.open(out).size
    assert width==2*w and (height==2*h or (full and height>=2*h))


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    print(browser.version)
    for mode in ['light','dark']:
        contrast(mode)
        for w,h in [(390,844),(1440,900),(360,800),(720,900)]:
            p = browser.new_page(viewport=dict(width=w,height=h),device_scale_factor=2,
                                 color_scheme=mode,is_mobile=w<=390,has_touch=w<=390)
            errors = []
            p.on('request',lambda q:errors.append(q.url) if not q.url.startswith('file:') else None)
            p.on('requestfailed',lambda q:errors.append(q.url))
            p.on('pageerror',lambda e:errors.append(str(e)))
            for slug in ['accueil','cron','pipeline','gates','etats']:
                p.goto((folder/(slug+'.html')).as_uri())
                p.evaluate('document.fonts.ready')
                assert p.evaluate('getComputedStyle(document.documentElement).colorScheme')=='light dark'
                controls(p)
                if os.getenv('CAPTURE_LEGACY') and (w==390 or (w==1440 and slug not in ['gates','etats'])):
                    capture(p,slug,mode,w,h)
                if slug in ['pipeline','gates']:
                    assert p.locator('.jobs').evaluate_all('els=>els.map(e=>e.children.length)') == [2,2 if slug=='pipeline' else 3,1,1,1]
                    keyboard(p,7 if slug=='pipeline' else 8)
                if slug=='pipeline':
                    assert p.evaluate('[...document.fonts].every(f=>f.status==="loaded")')
                    if w<=800:
                        for tab in ['palette','ordre','code','schema']:
                            p.locator(f'.tabs a[href="#{tab}"]').click()
                            assert p.locator('#'+tab).is_visible()
                            controls(p)
                            if os.getenv('CAPTURE_LEGACY') and tab=='code' and w==390:
                                capture(p,'pipeline-code',mode,w,h)
                    p.evaluate('document.querySelectorAll("details").forEach(e=>e.open=true)')
                    controls(p)
                if slug=='cron' and w==1440:
                    btn = p.locator('.result button')
                    width = btn.bounding_box()['width']
                    p.context.grant_permissions(['clipboard-write'])
                    btn.click()
                    assert not p.locator('#copy-error').is_visible()
                    p.wait_for_function('document.querySelector(".result button").innerText==="Copié"',timeout=1500)
                    assert btn.bounding_box()['width']==width
                    p.wait_for_function('document.querySelector(".result button").innerText==="Copier la phrase"',timeout=2500)
                assert not errors,errors
            p.close()
    browser.close()
    pages = sorted(f for f in folder.glob('*.html') if 'lot2.css' in f.read_text())
    assert len(pages) >= 9
    out = root/'captures'/'lot2'
    out.mkdir(exist_ok=True, parents=True)
    browser = pw.webkit.launch()
    print('WebKit', browser.version, [f.stem for f in pages])
    count = 0
    for mode in ['light', 'dark']:
        for w,h in [(390,844),(1440,900),(360,800),(810,900)]:
            for f in pages:
                p = browser.new_page(viewport=dict(width=w,height=h), device_scale_factor=2,
                                     color_scheme=mode, is_mobile=w<=390, has_touch=w<=390)
                errors = []
                p.on('request',lambda q:errors.append(q.url) if not q.url.startswith('file:') else None)
                p.on('requestfailed',lambda q:errors.append(q.url))
                p.on('pageerror',lambda e:errors.append(str(e)))
                assert not re.search(r'\u2014|etc\.|[\U0001F300-\U0001FAFF]| style=', f.read_text()), f
                p.goto(f.as_uri())
                p.evaluate('document.fonts.ready')
                controls(p)
                assert p.locator('h1').count()==1
                assert p.evaluate('''[...document.querySelectorAll('summary')].every(s =>
                    getComputedStyle(s).display==='flex' && s.parentElement.matches('.faq'))'''), f
                assert p.evaluate('''[...document.querySelectorAll('article details')].every(d =>
                    d.offsetWidth === document.querySelector('main').clientWidth)'''), f
                assert p.evaluate('''[...document.querySelectorAll('ins,del')].every(d =>
                    !['−','+'].includes(d.textContent.trim()[0]))'''), f
                if w in (390,1440):
                    for full in (False,True):
                        name = f'{f.stem}-{mode}-{w}' + ('-complet' if full else '')
                        dest = out/(name+'.png')
                        height = p.evaluate('document.documentElement.scrollHeight') if full else h
                        p.screenshot(path=dest, full_page=full, timeout=60000)
                        with Image.open(dest) as image:
                            assert image.size == (2*w,2*height), (name,image.size,height)
                        count += 1
                p.evaluate('document.querySelectorAll("details").forEach(d=>d.open=true)')
                controls(p)
                for btn in p.locator('[data-view]').all():
                    btn.evaluate('b=>b.click()')
                    controls(p)
                if f.stem == 'manifest':
                    code = p.locator('#manifest')
                    ref = (root.parent/'docs/references/application.k8s.yaml').read_text()
                    assert list(yaml.safe_load_all(code.text_content())) == list(yaml.safe_load_all(ref))
                    if w<=800:
                        for tab in ['plan','yaml','reglages']:
                            p.locator(f'.tabs a[href="#{tab}"]').click()
                            controls(p)
                    p.locator('#cpu').fill('150m')
                    assert '150m' in code.locator('.changed').text_content()
                    if w>800:
                        assert p.evaluate('''(()=>{const row=document.querySelector('.changed').getBoundingClientRect(),
                            pre=document.querySelector('#yaml pre').getBoundingClientRect();
                            return row.top>=pre.top && row.bottom<=pre.bottom && document.activeElement.id==='cpu'})()''')
                    p.locator('#auto input').last.fill('75')
                    assert 'averageUtilization: 75' in code.locator('.changed').text_content()
                    p.locator('#cpu').fill('')
                    assert p.locator('#valid.danger').count()==1
                    p.locator('#hpa').select_option(index=1)
                    assert 'replicas: 2' in code.text_content()
                assert not errors, errors
                p.close()
    browser.close()
    print('Lot 2 :', count, 'captures WebKit')
print('QA OK')
