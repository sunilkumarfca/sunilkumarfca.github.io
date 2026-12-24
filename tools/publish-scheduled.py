"""Publish approved story pages on their date.

Each folder _scheduled/YYYY-MM-DD/ holds <slug>.html (the finished page) and <slug>.json
(title, description, kind, date). Jekyll does not serve folders starting with "_", so these
pages are not on the website until this script moves them out, on or after their date (IST).

For each page due, the script:
  - moves the page to the site root,
  - adds it to stories.html (From the field / From readers), latest.html (keeps ten), feed.xml and sitemap.xml.
A json with a "url" field and no page (kind "notice") only adds a Latest and feed entry
pointing to that url, e.g. the reader story invitation.
Run by .github/workflows/publish-scheduled.yml every morning at 7:00 IST.
"""
import datetime, html, json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCHED = os.path.join(ROOT, '_scheduled')
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
today = datetime.datetime.now(IST).date()
if len(sys.argv) > 1:
    today = datetime.date.fromisoformat(sys.argv[1])


def rd(name):
    return open(os.path.join(ROOT, name), encoding='utf-8').read()


def wr(name, text):
    open(os.path.join(ROOT, name), 'w', encoding='utf-8').write(text)


def add_to_stories(m):
    s = rd('stories.html')
    box = 'reader-stories' if m['kind'] == 'reader' else 'field-stories'
    start = s.index('<div id="%s">' % box) + len('<div id="%s">' % box)
    end = s.index('</div>', start)
    inner = s[start:end]
    if '<ul class="story-list">' not in inner:
        inner = '\n<ul class="story-list">\n</ul>\n'
    label = {'field': 'From the field', 'personal': 'From my books', 'reader': 'Reader story'}[m['kind']]
    item = '<li><a href="/%s.html">%s</a> <span class="story-meta">· %s · %s</span><br><span class="story-desc">%s</span></li>\n' % (
        m['slug'], html.escape(m['title']), label, m['nice'], html.escape(m['desc']))
    inner = inner.replace('<ul class="story-list">\n', '<ul class="story-list">\n' + item, 1)
    s = s[:start] + inner + s[end:]
    if '.story-list' not in s:
        s = s.replace('</style>', '.story-list{list-style:none;padding:0;margin:0 0 8px;} .story-list li{padding:12px 0;border-bottom:1px solid var(--line);} '
                                  '.story-meta{color:var(--slate);font-size:.88rem;} .story-desc{color:var(--slate);font-size:.95rem;}\n</style>', 1)
    wr('stories.html', s)


def link(m):
    return m.get('url') or '/%s.html' % m['slug']


def add_to_latest(m):
    s = rd('latest.html')
    anchor = '<section>\n  <div class="wrap">\n'
    i = s.index(anchor) + len(anchor)
    block = ('    <div class="post">\n      <div class="date">%s</div>\n'
             '      <h3><a href="%s" style="color:inherit; text-decoration:none;">%s</a></h3>\n'
             '      <p>%s</p>\n      <p><a href="%s">Read →</a></p>\n    </div>\n') % (
        m['nice'], link(m), html.escape(m['title']), html.escape(m['desc']), link(m))
    s = s[:i] + block + s[i:]
    # keep the ten newest
    posts = [x.start() for x in re.finditer(r'    <div class="post">\n', s)]
    if len(posts) > 10:
        cut = posts[10]
        end = s.index('  </div>\n</section>', cut)
        s = s[:cut] + s[end:]
    wr('latest.html', s)


def add_to_feed(m):
    s = rd('feed.xml')
    d = datetime.date.fromisoformat(m['date'])
    pub = d.strftime('%a, %d %b %Y') + ' 07:00:00 +0530'
    url = 'https://sunilkumarfca.com' + link(m)
    item = ('  <item>\n    <title>%s</title>\n    <link>%s</link>\n    <guid isPermaLink="true">%s</guid>\n'
            '    <pubDate>%s</pubDate>\n    <description>%s</description>\n  </item>\n') % (
        html.escape(m['title']), url, url, pub, html.escape(m['desc']))
    s = s.replace('  <item>\n', item + '  <item>\n', 1)
    wr('feed.xml', s)


def add_to_sitemap(m):
    s = rd('sitemap.xml')
    url = 'https://sunilkumarfca.com/%s.html' % m['slug']
    if url not in s:
        s = s.replace('</urlset>', '  <url><loc>%s</loc><lastmod>%s</lastmod><priority>0.6</priority></url>\n</urlset>' % (url, m['date']))
    wr('sitemap.xml', s)


done = 0
if os.path.isdir(SCHED):
    for folder in sorted(os.listdir(SCHED)):
        try:
            due = datetime.date.fromisoformat(folder)
        except ValueError:
            continue
        if due > today:
            continue
        path = os.path.join(SCHED, folder)
        for f in sorted(os.listdir(path)):
            if not f.endswith('.json'):
                continue
            m = json.load(open(os.path.join(path, f), encoding='utf-8'))
            if m.get('url'):
                add_to_latest(m)
                add_to_feed(m)
            else:
                shutil.move(os.path.join(path, m['slug'] + '.html'), os.path.join(ROOT, m['slug'] + '.html'))
                add_to_stories(m)
                add_to_latest(m)
                add_to_feed(m)
                add_to_sitemap(m)
            os.remove(os.path.join(path, f))
            done += 1
            print('Published', m['slug'])
        if not os.listdir(path):
            os.rmdir(path)
print('%d page(s) published for %s' % (done, today))
