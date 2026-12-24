"""Check the static site before deployment. Run from the repository root."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
import json
import re
import xml.etree.ElementTree as ET

BASE = 'https://rodsolutionsllc.com/'


class Page(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.source = file.read_text()
        self.tags = []
        self.feed(self.source)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


pages = {BASE + str(f).removesuffix('index.html'): Page(f)
         for f in Path('.').rglob('index.html') if not set(f.parts) & {'node_modules', '.git'}}
urls = [node.text for node in ET.parse('sitemap.xml').findall('.//{*}loc')]
assert sorted(urls) == sorted(pages)
assert BASE + 'sitemap.xml' in Path('robots.txt').read_text()
titles, descriptions = set(), set()
for url, page in pages.items():
    tags = page.tags
    assert sum(t == 'h1' for t, _ in tags) == 1, url
    assert [a['href'] for _, a in tags if a.get('rel') == 'canonical'] == [url], url
    assert [a['content'] for _, a in tags if a.get('property') == 'og:url'] == [url]
    title, = re.findall('<title>(.*?)</title>', page.source, re.S)
    description, = [a['content'] for _, a in tags if a.get('name') == 'description']
    assert title.strip() and title.strip() not in titles, url
    assert description and description not in descriptions, url
    titles.add(title.strip())
    descriptions.add(description)
    data = [json.loads(s) for s in re.findall(
        '<script type="application/ld[+]json">(.*?)</script>', page.source, re.S)]
    assert data[0]['url'] == url
    assert BASE + '#business' in json.dumps(data[0])
    if url != BASE:
        crumbs = data[-1]['itemListElement']
        assert crumbs[-1]['item'] == url
        assert all(item['item'] in pages for item in crumbs)
    for tag, attrs in tags:
        for key in ('href', 'src'):
            if key not in attrs:
                continue
            dest = urlsplit(urljoin(url, attrs[key]))
            if dest.hostname != 'rodsolutionsllc.com':
                continue
            target = BASE + dest.path.lstrip('/')
            if target in pages:
                if dest.fragment:
                    assert any(a.get('id') == dest.fragment for _, a in pages[target].tags), (url, dest)
            else:
                assert Path(dest.path.lstrip('/')).is_file(), (url, dest)
print(f'{len(pages)} pages passed sitemap, metadata, schema references and link checks')
