"""Run from the repository root. All network requests are intercepted."""
import os, shutil
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which('chromium'))
    p = b.new_page()
    p.set_default_timeout(6000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    sent = []

    def route(r):
        u = r.request.url
        if u.startswith('https://local.test/'):
            path = u.removeprefix('https://local.test/').split('?')[0]
            file = Path(path or 'index.html').resolve()
            if file.is_dir():
                file = file / 'index.html'
            assert file.is_relative_to(Path.cwd())
            if file.is_file():
                if file.name == "index.html":
                    html = file.read_text().replace('data-widget="40d0b418818633419b96ca17d7f"', 'data-widget=""')
                    return r.fulfill(body=html, content_type="text/html")
                return r.fulfill(path=file)
            errors.append(u)
        if u == 'https://usebasin.com/f/831cf9ec4fce':
            sent.append(r.request.post_data_buffer)
            return r.fulfill(status=500 if len(sent) == 1 else 200, headers={'Access-Control-Allow-Origin': '*'}, json={'success': True})
        r.abort()
    p.route('**/*', route)
    for area in ('service-areas', 'service-areas/baltimore', 'service-areas/washington-dc'):
        p.goto(f'https://local.test/{area}/')
        p.add_script_tag(path=os.environ['AXE_PATH'])
        for width in (320, 390, 1440):
            p.set_viewport_size({'width': width, 'height': 850})
            assert p.evaluate('document.documentElement.scrollWidth') == width
            issues = p.evaluate('async () => (await axe.run()).violations.map(v => v.id)')
            assert not issues, issues
        p.click('section.split a[href="/?service=asbestos-abatement#contact"]')
        assert p.input_value('select[name="Service"]') == 'Asbestos Abatement'
    for slug, service in [
        ('asbestos-abatement', 'Asbestos Abatement'),
        ('demolition', 'Demolition'),
        ('asbestos-testing', 'Asbestos Testing'),
        ('general-contracting', 'General Contracting'),
    ]:
        p.goto(f'https://local.test/services/{slug}/')
        p.add_script_tag(path=os.environ['AXE_PATH'])
        assert p.locator('header a[href="tel:+12405135838"]').is_visible()
        assert p.locator('img.service-image').evaluate('img => img.naturalWidth > 0')
        coverage = p.locator('main p').filter(has=p.locator('a[href="/service-areas/"]'))
        assert coverage.count() == 1, slug
        text = " ".join(coverage.inner_text().split())
        assert 'all of Baltimore City and Washington, D.C.' in text, slug
        assert '80-minute drive of Hagerstown without traffic' in text, slug
        for width in (320, 1440):
            p.set_viewport_size({'width': width, 'height': 850})
            p.evaluate('document.fonts.ready')
            assert coverage.is_visible(), (slug, width)
            assert coverage.locator('a[href="/service-areas/"]').is_visible(), (slug, width)
            assert p.evaluate('document.documentElement.scrollWidth') == width
            violations = p.evaluate('async () => (await axe.run()).violations.map(v => v.id)')
            assert not violations, (slug, width, violations)
        assert p.get_attribute('header .header-cta', 'href') == f'/?service={slug}#contact'
        for selector in ('a.btn', 'footer a[href$="#contact"]'):
            if selector.startswith('footer'):
                p.goto(f'https://local.test/services/{slug}/')
            p.click(selector)
            p.wait_for_selector('#contact')
            assert p.url == f'https://local.test/?service={slug}#contact'
            assert p.input_value('select[name="Service"]') == service
            assert not sent
    p.goto('https://local.test/')
    p.add_script_tag(path=os.environ['AXE_PATH'])
    for w in (1440, 1024, 768, 390, 320):
        p.set_viewport_size({'width': w, 'height': 900})
        p.evaluate('document.fonts.ready')
        assert w == p.evaluate('document.documentElement.scrollWidth')
        assert p.locator('header .header-cta').is_visible() == (w > 1150)
        assert p.locator('.quick-contact a:visible').count() == 2
        assert p.locator('.quick-contact a').first.get_attribute('href') == '#contact'
        assert p.locator('.quick-contact a').last.get_attribute('href') == 'https://wa.me/12405135838'
        assert p.locator('.highlights strong').all_text_contents() == ['1,000+', '50+', '6+', '1,000+']
        assert p.locator('.review-card').count() == 3
        shown = p.locator('.review-card:visible')
        assert shown.count() == (3 if w >= 960 else 1)
        if w >= 960:
            boxes = [card.bounding_box() for card in shown.all()]
            assert len({b['x'] for b in boxes}) == 3
            assert len({b['y'] for b in boxes}) == 1
        assert p.locator('.review-actions a').count() == 3
        for link, url in zip(p.locator('.review-actions a').all(), [
            'https://g.page/r/CVUD9eb32dvbEAE',
            'https://g.page/r/CVUD9eb32dvbEBU/review',
            'https://public.trustindex.io/reviews/rodsolutionsllc.com/lang/en'
        ]):
            assert link.is_visible() and link.get_attribute('href') == url
            assert link.get_attribute('target') == '_blank'
            assert link.bounding_box()['height'] >= 44
        if w in (1440, 390):
            assert not p.evaluate('async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])')
    assert p.locator('a[href="tel:+12405135838"]').count() == 4
    assert p.locator('a[href="mailto:rodsolutionsllc@gmail.com"]').count() == 1
    assert p.evaluate('Array.from(document.links).every(a=>!a.hash||document.querySelector(a.hash))')
    # Vertical scrolling and cancelled gestures should preserve autoplay.
    for finish in ('touchend', 'touchcancel'):
        p.locator('.reviews-grid').evaluate("""(el, finish) => {
          for (const [type, y] of [['touchstart', 200], [finish, 60]]) {
            const t = new Touch({identifier: 1, target: el, clientX: 110, clientY: y});
            el.dispatchEvent(new TouchEvent(type, {
              touches: type === 'touchstart' ? [t] : [], changedTouches: [t]
            }));
          }
        }""", finish)
        assert p.inner_text('#review-play') == 'Pause'
        assert p.inner_text('#review-position') == '1 / 3'
    p.locator('#review-next').click()
    assert p.inner_text('#review-position') == '2 / 3'
    assert p.inner_text('#review-play') == 'Play'
    p.click('#review-prev')
    p.click('#review-prev')
    assert 'Jennifer P' in p.inner_text('.review-card[aria-hidden=false]')
    p.mouse.move(0, 0)
    p.locator('#review-play').press('Enter')
    p.wait_for_function("document.querySelector('#review-position').textContent === '1 / 3'", timeout=15000)
    p.emulate_media(reduced_motion='reduce')
    p.wait_for_selector('#review-play:text("Play")')
    p.emulate_media(reduced_motion='no-preference')
    assert p.locator(".highlights a").count() == 4
    for item, service in zip(p.locator("#planner details").all(), ["Asbestos Testing", "Asbestos Abatement", "General Contracting"]):
        item.locator("summary").click()
        p.wait_for_selector(".quick-contact:visible")
        item.locator("a").click()
        assert p.input_value("select") == service
        p.wait_for_selector(".quick-contact", state="hidden")
    for item in p.locator('#faq details').all():
        item.locator('summary').click()
        assert item.locator('p').is_visible()
    p.click('#menu')
    p.keyboard.press('Escape')
    assert not p.is_visible('nav')
    p.click('#menu')
    p.click('nav a[href="#services"]')
    p.evaluate("document.querySelector('#reviews').scrollIntoView()")
    p.wait_for_selector('#background-toggle')
    p.click('#background-toggle')
    if p.get_attribute('#background-toggle','aria-label').startswith('Play'):
        p.click('#background-toggle')
    previous = p.inner_text('#count')
    p.wait_for_function("prior=>document.querySelector('#count').textContent!==prior",arg=previous,timeout=10000)
    p.wait_for_function("()=>document.querySelector('.project-backdrop img:last-child').src===document.querySelector('#slide').src")
    p.click('#background-toggle')
    assert p.get_attribute('#rotate','aria-label').startswith('Play')
    p.click('#start-gallery')
    p.wait_for_selector('dialog span:text-matches("^2 /")',timeout=9000)
    p.click('#play-gallery')
    p.keyboard.press('Escape')
    p.emulate_media(reduced_motion='reduce')
    p.reload()
    assert p.get_attribute('#rotate','aria-label').startswith('Play')
    p.click('#rotate')
    p.wait_for_selector('#count:text("02")',timeout=9000)
    p.click('#rotate')
    for n in [3,4,5,1]:
        p.click('[aria-label="Next project"]')
        assert p.inner_text('#count') == f'0{n}'
        p.eval_on_selector('#slide', 'el=>el.decode()')
    p.click('[aria-label="Previous project"]')
    assert p.inner_text('#count') == '05'
    def swipe_left(selector):
        p.eval_on_selector(selector, """el=>{
          for(const [type,x] of [['touchstart',240],['touchend',40]]){
            const touch=new Touch({identifier:1,target:el,clientX:x,clientY:120});
            el.dispatchEvent(new TouchEvent(type,{touches:type==='touchstart'?[touch]:[],changedTouches:[touch],bubbles:true}));
          }
        }""")
    swipe_left('.hero')
    assert p.inner_text('#count') == '01'
    assert p.inner_text('#caption').lower() == 'preparation in progress'
    p.click('#start-gallery')
    assert p.inner_text('#play-gallery') == 'Play'
    swipe_left('dialog img')
    assert p.inner_text('dialog span').startswith('2 /')
    p.keyboard.press('Escape')
    for link in p.locator('.photo').all():
        link.click()
        p.eval_on_selector('dialog img', 'el=>el.decode()')
        p.keyboard.press('ArrowRight')
        p.keyboard.press('ArrowLeft')
        assert p.get_attribute('dialog img', 'src') == link.evaluate('a=>a.href')
        p.keyboard.press('Escape')
    for article in p.locator('article').all():
        article.locator('summary').click()
        a = article.locator('a[data-service]')
        a.click()
        assert p.input_value('select') == a.get_attribute('data-service')
    p.click('[type=submit]')
    assert not sent
    p.fill('[name=Name]', 'Test Name')
    p.fill('[name=Email]', 'test@example.com')
    p.set_input_files('[type=file]', [{'name': 'one.pdf', 'mimeType': 'application/pdf', 'buffer': b'example'}, {'name': 'two.jpg', 'mimeType': 'image/jpeg', 'buffer': b'photo'}])
    p.click('[type=submit]')
    p.wait_for_selector('#failed')
    assert p.locator('#failed a[href^="mailto:rodsolutionsllc@gmail.com"]').is_visible()
    assert p.locator('#failed a[href="tel:+12405135838"]').is_visible()
    p.click('[type=submit]')
    p.wait_for_selector('#thanks')
    assert p.inner_text('#thanks-title') == 'Thank you, Test Name!'
    assert 'general contracting' in p.inner_text('#thanks-service')
    assert p.get_attribute('#thanks a[href^="https"]', 'href') == 'https://wa.me/12405135838'
    assert p.evaluate('document.activeElement.id') == 'thanks'
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert len(sent) == 2 and all((all((x in body for x in [b'one.pdf', b'two.jpg', b'Test Name', b'test@example.com', b'General Contracting', b'Attachments[]'])) for body in sent))
    assert not errors, errors
    print('Passed controls, links, validation, multipart submission, error, retry, success')
    assert not p.locator('#trustindex iframe').count()
    for offline in (True, False):
        p.goto('https://local.test/')
        p.evaluate("""offline => {
          const host = document.querySelector('#trustindex');
          host.dataset.widget = 'testWidgetOnly';
          const append = host.append.bind(host);
          host.append = frame => {
            const mock = offline ? '' : '<div class="ti-review-item"><div class="ti-review-content">Test</div></div>';
            frame.srcdoc = frame.srcdoc.split('<script defer async')[0] + mock;
            append(frame);
          };
          previewTrustindex(host);
        }""", offline)
        if offline:
            p.locator('#trustindex iframe').wait_for(state='detached', timeout=15000)
            assert p.locator('.reviews-grid').is_visible()
        else:
            p.wait_for_selector('#trustindex iframe')
            assert p.locator('.reviews-grid').is_hidden()
    assert not errors, errors
    print("Simulated widget and offline fallback passed")
