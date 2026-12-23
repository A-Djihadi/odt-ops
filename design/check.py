from pathlib import Path
import json, yaml
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent

def lum(h):
    rgb=[int(h[i:i+2],16)/255 for i in [1,3,5]]
    return sum(k*(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for k,v in zip([.2126,.7152,.0722],rgb))

def ratio(a,b):
    x,y=sorted([lum(a),lum(b)])
    return (y+.05)/(x+.05)

with sync_playwright() as pw:
    import os
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    print(browser.version)
    for variant in ['relais','registre']:
        folder=root/variant
        data=json.loads((folder/'tokens.json').read_text())
        jobs=yaml.safe_load((folder/'pipeline.yml').read_text())
        assert [jobs[j]['stage'] for j in ('lint','tests','gitleaks','trivy','build','container-image','deploy')]==['verify']*2+['security']*2+['build','image','deploy']
        for mode in ['dark','light']:
            c=data[mode]
            for k in ['text','muted','accent']:
                ratios=[ratio(c[k],c[t]) for t in ['bg','panel','tint']]
                print(variant,mode,k,*map(lambda n:round(n,2),ratios))
                assert min(ratios)>=4.5
            assert min(ratio(c['on-accent'],c[k]) for k in ['accent','hover'])>=4.5
            for w,h in [(390,844),(1440,900),(360,800),(720,900)]:
                p=browser.new_page(viewport=dict(width=w,height=h),device_scale_factor=2,color_scheme=mode,is_mobile=w<=390,has_touch=w<=390)
                errors=[]
                p.on('request',lambda q:errors.append(q.url) if not q.url.startswith('file:') else None)
                p.on('requestfailed',lambda q:errors.append(q.url))
                for slug in ['accueil','cron','pipeline']:
                    p.goto((folder/(slug+'.html')).as_uri())
                    p.evaluate('document.fonts.ready')
                    assert not errors,errors
                    assert p.evaluate('document.documentElement.scrollWidth')<=w,(w,slug)
                    assert not p.locator('a,button,input,summary,select').evaluate_all('els=>els.filter(e=>e.getClientRects().length && (e.offsetWidth<44 || e.offsetHeight<44)).map(e=>e.outerHTML)'),slug
                    if w in (390,1440):
                        file=root/'captures'/f'{variant}-{slug}-{mode}-{w}.png'
                        p.screenshot(path=file)
                        assert Image.open(file).size==(2*w,2*h)
                    p.keyboard.press('Tab')
                    assert p.evaluate('getComputedStyle(document.activeElement).outlineStyle')=='solid'
                    if slug=='pipeline':
                        assert p.locator('.node').count()==9 and p.locator('.gate').count()==2
                        if w<=390:
                            for tab in ['palette','ordre','code','schema']:
                                p.locator(f'.tabs a[href="#{tab}"]').click()
                                assert p.locator('#'+tab).is_visible()
                                if tab=='code' and w==390:
                                    p.screenshot(path=root/'captures'/f'{variant}-pipeline-code-{mode}-390.png')
                p.close()
    browser.close()
print('QA OK')
