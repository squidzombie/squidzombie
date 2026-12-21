#!/usr/bin/env python3
"""Builds the living painting's pictures from works.tsv.

    python3 -I tools/painting/build.py <cache-dir>

For every row of works.tsv, in order, this asks the work's own museum for its
record, checks the record says the work is public domain or CC0 (and stops if
it doesn't), downloads one image, shrinks it to 1600px on the long edge and
writes:

    painting/img/NN-artist-title.jpg   the picture the brushes read from
    painting/scenes.js                 the list the page loads, in journey order
    painting/CREDITS.md                title, artist, date, institution, link, licence

Keep the cache folder outside the repo: it holds the museums' full-size files.
Needs Pillow and numpy.

Each source's rules, as read from its documentation in December 2026:

  The Met  (metmuseum.github.io)
    One object: /public/collection/v1/objects/{id}. Public domain is the
    `isPublicDomain` field; search (now /v1.1/search, paginated) cannot filter
    on it, so it is checked per object. No key. At most 80 requests a second;
    this runs far below that. Data is CC0; Open Access images are free for any use.

  Art Institute of Chicago  (api.artic.edu/docs)
    One artwork: /api/v1/artworks/{id}. Public domain is `is_public_domain`.
    Images come from IIIF: {iiif}/{image_id}/full/{width},/0/default.jpg. 843 is
    the size they prefer; 1686 is allowed for public-domain works where there is
    a need, which a 1600px source is. One request a second, one at a time, with an
    AIC-User-Agent header naming the project. Public-domain images are CC0; they
    ask for the caption "Artist. Title, Date. The Art Institute of Chicago."

  Wikimedia Commons  (User-Agent policy, API:Etiquette, Wikimedia APIs/Rate limits)
    prop=imageinfo with iiprop=extmetadata gives LicenseShortName and
    Copyrighted. Requests go one at a time with a descriptive User-Agent, maxlag
    set and Retry-After obeyed. Thumbnails only exist at standard widths
    (…960, 1280, 1920, 3840) and are served from thumb.wikimedia.org; originals
    come from upload.wikimedia.org. The original is used when it is a sensible
    size (under 30 MB), otherwise the 1920 thumbnail, and it is shrunk here.
"""
import hashlib, io, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'painting')
LONG_EDGE = 1600
UA = 'squidzombie-living-painting/1.0 (https://squidzombie.com; personal art project)'
HEADERS = {'User-Agent': UA, 'AIC-User-Agent': 'squidzombie-living-painting (https://squidzombie.com)'}
# seconds between requests to each host: well inside what each source asks
GAP = {'collectionapi.metmuseum.org': 0.25, 'images.metmuseum.org': 0.5, 'api.artic.edu': 1.1, 'www.artic.edu': 1.5,
       'commons.wikimedia.org': 7.0, 'upload.wikimedia.org': 7.0}
last_hit = {}
Image.MAX_IMAGE_PIXELS = 400_000_000        # the Met's originals are large


class NotPublicDomain(Exception):
    pass


def fetch(url, cache, binary=False):
    """One polite request, kept in the cache folder so a re-run asks for nothing twice."""
    path = os.path.join(cache, hashlib.sha1(url.encode()).hexdigest() + ('.bin' if binary else '.json'))
    if os.path.exists(path) and os.path.getsize(path) > 0:
        data = open(path, 'rb').read()
        return data if binary else json.loads(data)
    host = urllib.parse.urlparse(url).netloc
    for attempt in range(6):
        wait = GAP.get(host, 2.0) - (time.time() - last_hit.get(host, 0))
        if wait > 0:
            time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=120) as r:
                data = r.read()
            last_hit[host] = time.time()
            open(path, 'wb').write(data)
            return data if binary else json.loads(data)
        except urllib.error.HTTPError as e:
            last_hit[host] = time.time()
            if e.code in (429, 503):
                time.sleep(int(e.headers.get('Retry-After') or 10) + 5)
                continue
            raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            last_hit[host] = time.time()
            time.sleep(5 * (attempt + 1))
    raise RuntimeError('gave up on ' + url)


def met(ident, cache):
    d = fetch(f'https://collectionapi.metmuseum.org/public/collection/v1/objects/{ident}', cache)
    if d.get('isPublicDomain') is not True or not d.get('primaryImage'):
        raise NotPublicDomain(f"met {ident}: isPublicDomain={d.get('isPublicDomain')!r}")
    return dict(title=d['title'], artist=d.get('artistDisplayName') or d.get('culture') or '', date=d.get('objectDate') or '',
                place='The Metropolitan Museum of Art', link=d['objectURL'], licence='Public domain (The Met Open Access, CC0)', label='Public domain',
                flag='isPublicDomain: true', image=d['primaryImage'])


def aic(ident, cache):
    r = fetch(f'https://api.artic.edu/api/v1/artworks/{ident}?fields=id,title,artist_title,date_display,image_id,is_public_domain', cache)
    d = r['data']
    if d.get('is_public_domain') is not True or not d.get('image_id'):
        raise NotPublicDomain(f"aic {ident}: is_public_domain={d.get('is_public_domain')!r}")
    return dict(title=d['title'], artist=d.get('artist_title') or '', date=d.get('date_display') or '',
                place='The Art Institute of Chicago', link=f'https://www.artic.edu/artworks/{ident}', licence='CC0 Public Domain Designation', label='CC0',
                flag='is_public_domain: true', image=f"{r['config']['iiif_url']}/{d['image_id']}/full/1686,/0/default.jpg")


def commons(ident, cache):
    q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'maxlag': 5, 'titles': ident, 'prop': 'imageinfo',
                                'iiprop': 'url|size|extmetadata', 'iiurlwidth': 1920})
    r = fetch('https://commons.wikimedia.org/w/api.php?' + q, cache)
    page = next(iter(r['query']['pages'].values()))
    if 'imageinfo' not in page:
        raise RuntimeError(f'commons: no such file {ident!r}')
    ii = page['imageinfo'][0]
    ext = {k: re.sub(r'<[^>]+>', '', str(v.get('value', ''))).strip() for k, v in ii['extmetadata'].items()}
    short = ext.get('LicenseShortName', '')
    free = short.lower() in ('public domain', 'cc0', 'cc0 1.0') or short.upper().startswith('PD')
    if not free or ext.get('Copyrighted', '').lower() != 'false':
        raise NotPublicDomain(f"commons {ident}: LicenseShortName={short!r} Copyrighted={ext.get('Copyrighted')!r}")
    return dict(title=ext.get('ObjectName', ident), artist=ext.get('Artist', ''), date=ext.get('DateTimeOriginal', ''),
                place='', link=ii['descriptionurl'], licence=short + ' (Wikimedia Commons)', label='Public domain',
                flag=f'LicenseShortName: {short}; Copyrighted: False',
                image=ii['url'] if ii.get('size', 0) < 30e6 or not ii.get('thumburl') else ii['thumburl'])


SOURCES = {'met': met, 'aic': aic, 'commons': commons}


def trim_borders(im, extra=0.0):
    """Museum photographs often show the canvas edge, a sliver of frame or a black
    surround. A border painted across the screen's edge would be painted forever, so
    it is cut off here: lines at an edge that are far darker than the picture just
    inside them, or one flat colour, go; then a hair more all round (plus `extra`,
    a fraction per side, for frames this can't see)."""
    g = np.asarray(im.convert('L').resize((300, max(8, round(300 * im.height / im.width)))), dtype=float)
    cut = []
    for lines in (g, g[::-1], g.T, g.T[::-1]):                 # top, bottom, left, right
        n = len(lines)
        ref = np.median(lines[int(n * 0.08):int(n * 0.2)].mean(axis=1))
        k = 0
        for i in range(int(n * 0.07)):
            mean, spread = lines[i].mean(), lines[i].std()
            if (mean < 0.5 * ref and mean < 40) or (spread < 5 and abs(mean - ref) > 25):
                k = i + 1
        cut.append(k / n + (0.006 if k else 0) + 0.006 + extra)
    top, bottom, left, right = cut
    w, h = im.size
    return im.crop((round(left * w), round(top * h), round(w - right * w), round(h - bottom * h)))


def slug(text, limit):
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', text)).strip('-')[:limit].strip('-')


def short_artist(name):
    return re.sub(r'\s*\(.*$', '', name).strip()


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    cache = sys.argv[1]
    os.makedirs(cache, exist_ok=True)
    os.makedirs(os.path.join(OUT, 'img'), exist_ok=True)
    rows = []
    for line in open(os.path.join(HERE, 'works.tsv'), encoding='utf-8'):
        if line.strip() and not line.startswith('#'):
            rows.append((line.rstrip('\n').split('\t') + [''] * 7)[:7])

    scenes, credits, kept = [], [], set()
    for n, (src, ident, opts, title, artist, date, place) in enumerate(rows, 1):
        opt = {k: float(v) for k, v in (pair.split('=') for pair in opts.split())}
        w = SOURCES[src](ident, cache)                      # raises NotPublicDomain: nothing is written for that work
        for key, override in (('title', title), ('artist', artist), ('date', date), ('place', place)):
            if override:
                w[key] = override
        im = Image.open(io.BytesIO(fetch(w['image'], cache, binary=True))).convert('RGB')
        im = trim_borders(im, opt.get('trim', 0.0))
        im.thumbnail((LONG_EDGE, LONG_EDGE), Image.LANCZOS)
        name = f"{n:02d}-{slug(short_artist(w['artist']).split()[-1] if w['artist'] else 'unknown', 16)}-{slug(w['title'], 34)}.jpg"
        im.save(os.path.join(OUT, 'img', name), 'JPEG', quality=80, optimize=True, progressive=True)
        kept.add(name)
        # a dozen colours across, so the page can block the picture in before the file arrives
        pw = 12
        ph = max(4, round(pw * im.height / im.width))
        pv = im.resize((pw, ph), Image.LANCZOS)
        px = pv.tobytes()
        scene = {'f': 'img/' + name, 't': w['title'], 'a': short_artist(w['artist']), 'd': w['date'], 'i': w['place'],
                 'u': w['link'], 'l': w['label'], 'pw': pw, 'p': px.hex()}
        for key in ('fx', 'fy'):
            if key in opt:
                scene[key] = opt[key]
        scenes.append(scene)
        credits.append((n, w, name))
        print(f"{n:02d} {src:7} {w['flag']:42} {im.width}x{im.height} {os.path.getsize(os.path.join(OUT, 'img', name)) // 1024:4d}KB  {short_artist(w['artist'])}: {w['title']}", flush=True)

    for stale in set(os.listdir(os.path.join(OUT, 'img'))) - kept:
        os.remove(os.path.join(OUT, 'img', stale))

    with open(os.path.join(OUT, 'scenes.js'), 'w', encoding='utf-8') as f:
        f.write('// Generated by tools/painting/build.py from tools/painting/works.tsv. Do not edit by hand.\n')
        f.write('// f file, t title, a artist, d date, i institution, u source page, l licence,\n')
        f.write('// p a few colours (pw across) to block the picture in before its file loads, fx/fy where to crop around.\n')
        f.write('window.PAINTING_SCENES = [\n')
        for s in scenes:
            f.write('  ' + json.dumps(s, ensure_ascii=False) + ',\n')
        f.write('];\n')

    with open(os.path.join(OUT, 'CREDITS.md'), 'w', encoding='utf-8') as f:
        f.write('# The living painting: credits\n\n')
        f.write(f'The {len(credits)} paintings the brushes paint from, in the order of the journey. Every one is marked public domain or CC0\n')
        f.write('by the institution that published it; the flag checked for each is in the last column. The files in `img/` are\n')
        f.write(f'copies resized to {LONG_EDGE}px on the long edge. Generated by `tools/painting/build.py`.\n\n')
        f.write('| # | Title | Artist | Date | Institution | Source | Licence | Flag checked | File |\n|---|---|---|---|---|---|---|---|---|\n')
        for n, w, name in credits:
            cell = lambda s: str(s).replace('|', '/').replace('\n', ' ')
            f.write(f"| {n} | {cell(w['title'])} | {cell(w['artist'])} | {cell(w['date'])} | {cell(w['place'])} | [source]({w['link']}) | {cell(w['licence'])} | `{cell(w['flag'])}` | `img/{name}` |\n")
    total = sum(os.path.getsize(os.path.join(OUT, 'img', k)) for k in kept)
    print(f'{len(scenes)} pictures, {total / 1e6:.1f} MB in painting/img')


if __name__ == '__main__':
    main()
