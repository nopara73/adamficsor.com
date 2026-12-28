"""Render the recording and writing archives as dependency-free HTML."""
import json
import re
from datetime import date
from html import escape, unescape
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "content" / "archive.json").read_text(encoding="utf-8"))
WORK = json.loads((ROOT / "content" / "work.json").read_text(encoding="utf-8"))
NAV = [("index.html", "Main"), ("memoir/", "Memoirs"), ("work.html", "Work"), ("podcast.html", "Podcast"),
       ("talks.html", "Public speaking"), ("interviews.html", "Interviews"), ("writing.html", "Writing")]


def link(url, label):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def human_date(value):
    try:
        parsed = date.fromisoformat(value)
        return f"{parsed.day} {parsed.strftime('%B %Y')}"
    except ValueError:
        if len(value) == 7:
            return date.fromisoformat(value + "-01").strftime("%B %Y")
        return value


def page(filename, title, description, body):
    nav = '<span aria-hidden="true"> || </span>'.join(
        f'<a href="{url}"' + (' aria-current="page"' if url == filename else '') + f'>{label}</a>'
        for url, label in NAV
    )
    return f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)} — Ádám Ficsór</title>
  <meta name="description" content="{escape(description, quote=True)}">
  <link rel="canonical" href="https://adamficsor.com/{filename}">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header>
    <h1><a href="./">Ádám Ficsór</a></h1>
    <nav aria-label="Main navigation">{nav}</nav>
  </header>
  <main id="main">
{body}
  </main>
  <footer><p><a href="./">Main</a> · <a href="work.html">Work</a> · <a href="https://github.com/nopara73">GitHub</a> · <a href="https://nopara73.medium.com/">Medium</a></p></footer>
</body>
</html>
'''


def entries(items):
    return '<dl class="entries archive">\n' + '\n'.join(items) + '\n</dl>'


def entry(title, text, links="", element_id="", legacy_id=""):
    ident = f' id="{escape(element_id)}"' if element_id else ''
    legacy = f' id="{escape(legacy_id)}"' if legacy_id else ''
    return f'<div{ident}><dt{legacy}>{title}</dt><dd>{text}' + (f'<br>{links}' if links else '') + '</dd></div>'


def grouped(items, render, prefix=''):
    sections = []
    dated = [item for item in items if item.get('date')]
    for year in sorted({item['date'][:4] for item in dated}, reverse=True):
        rows = [render(item) for item in reversed(dated) if item['date'].startswith(year)]
        ident = f'{prefix}year-{year}'
        sections.append(f'<section aria-labelledby="{ident}"><h2 id="{ident}">{year}</h2>{entries(rows)}</section>')
    undated = [render(item) for item in items if not item.get('date')]
    if undated:
        ident = f'{prefix}undated'
        sections.append(f'<section aria-labelledby="{ident}"><h2 id="{ident}">Undated</h2>{entries(undated)}</section>')
    return '\n'.join(sections)


def talk(item):
    display_title = item.get('display_title', item['title'])
    title = link(item['recording'], display_title) if item.get('recording') else escape(display_title)
    label = human_date(item['date'])
    if item['date_basis'].startswith('Upload'):
        label = 'Published ' + label
    elif item['date_basis'].startswith('Conference year'):
        label += ' conference'
    elif item['date_basis'] == 'Event range':
        label = item['date_label']
    note = item.get('display_note', '')
    if item.get('event'):
        label = item['event'] + ' · ' + label
    details = f'<span class="record-meta">{escape(label)}</span>'
    if note:
        details += '<br>' + escape(note)
    links = []
    if item.get('slides'):
        links.append(link(item['slides'], 'Slides'))
    for source in item.get('evidence', []):
        links.append(link(source['url'], source['label']))
    return entry(title, details, ' · '.join(links))


def interview(item):
    label = human_date(item['date']) if item.get('date') else 'Publication date unknown'
    if item.get('date_label'):
        label = item['date_label']
    elif not item.get('date'):
        pass
    elif item['date_basis'].startswith(('Video publication', 'Article publication')):
        label = 'Published ' + label
    elif item['date_basis'] == 'Original interview article':
        label = 'Published ' + label
    elif item['date_basis'].startswith('Live broadcast'):
        label = 'Broadcast ' + label
    else:
        label = 'Released ' + label
    publisher = item.get('display_publisher', item['publisher'])
    text = f'<span class="record-meta">{escape(publisher)} · {escape(label)}</span>'
    if item.get('display_note'):
        text += '<br>' + escape(item['display_note'])
    links = []
    if item.get('full_video'):
        links.append(link(item['full_video'], 'Full video'))
    if item.get('source') and item['source'] != item['url']:
        label = item.get('source_label', 'Excerpt' if item['source'].startswith('https://www.youtube.com/') else 'Episode page')
        links.append(link(item['source'], label))
    links.extend(link(source['url'], source['label']) for source in item.get('extra_links', []))
    return entry(link(item['url'], item.get('display_title', item['title'])), text, ' · '.join(links), item.get('research_id', ''))


talk_body = '''    <section aria-labelledby="talks">
      <h2 id="talks">Public speaking</h2>
    </section>
''' + grouped(DATA['talks'], talk)

interview_body = '''    <section aria-labelledby="interviews">
      <h2 id="interviews">Interviews</h2>
      <p class="section-content">Conversations where I’m the guest. See also the <a href="podcast.html">podcasts I host</a>.</p>
      <p class="section-content"><a href="#written-interviews">Written interviews</a> · <a href="#reported-comments">Comments in articles</a></p>
    </section>
''' + grouped(DATA['guest_interviews'], interview)

interview_body += '''
    <section aria-labelledby="written-interviews">
      <h2 id="written-interviews">Written interviews</h2>
    </section>
''' + grouped(DATA.get('written_interviews', []), interview, 'written-')
interview_body += '''
    <section aria-labelledby="reported-comments">
      <h2 id="reported-comments">Comments in articles</h2>
      <p class="section-content">Articles that include comments I gave the publication.</p>
    </section>
''' + grouped(DATA.get('reported_interviews', []), interview, 'comments-')

episodes = []
for item in DATA['selected_hosted_episodes']:
    episodes.append(entry(link(item['url'], item['guest']),
                          f'<span class="record-meta">Published {human_date(item["date"])}</span><br>{escape(item.get("description", item["title"]))}'))
podcast_body = '''    <section aria-labelledby="podcast">
      <h2 id="podcast">Immortal Combat</h2>
      <div class="section-content">
        <p>I’ve hosted this podcast about longevity since 2024.</p>
        <p><a href="https://www.youtube.com/playlist?list=PL4nqc85w185sO4i7eR3oUO_lMmlJ2K1cL">All episodes</a> · <a href="https://www.youtube.com/@nopara73">My YouTube channel</a></p>
      </div>
    </section>
    <section aria-labelledby="episodes">
      <h2 id="episodes">Three conversations to start with</h2>
''' + entries(episodes[:3]) + '''
    </section>
    <section aria-labelledby="more-episodes">
      <h2 id="more-episodes">More episodes</h2>
''' + entries(episodes[3:]) + '\n    </section>'

value_rows = [entry(link(item['url'], item['guest']),
                    f'<span class="record-meta">Published {human_date(item["date"])}</span>' +
                    ('<br>' + escape(item['description']) if item['description'] else ''))
              for item in DATA['value_series']]
podcast_body += '''
    <section aria-labelledby="pursuit-of-value">
      <h2 id="pursuit-of-value">Pursuit of Value with Derek Mazzone</h2>
      <div class="section-content">
        <p>In 2023, I recorded eight conversations with Derek Mazzone about his book <i>The Pursuit of Value: A Philosophy of Loss and Equanimity</i>.</p>
        <p><a href="https://www.youtube.com/playlist?list=PL4nqc85w185uz_WBVDXMyZBCGbe8BUgdJ">Full series</a></p>
      </div>
''' + entries(value_rows) + '\n    </section>'

other_rows = [entry(link(item['url'], item.get('display_guest', item['guest'])),
                    f'<span class="record-meta">Published {human_date(item["date"])}</span><br>{escape(item["description"])}')
              for item in DATA['other_conversations']]
block_rows = []
for item in DATA['cohosted_podcasts']:
    examples = ' · '.join(link(show['url'], f'{show["label"]} ({show["date"][:4]})')
                          for show in item['examples'])
    block_rows.append(entry(link(item['url'], item['guest']), escape(item['description']),
                            examples, item.get('id', '')))

podcast_body += '<section aria-labelledby="other-conversations"><h2 id="other-conversations">Other podcasts and conversations</h2>' + entries(other_rows + block_rows) + '</section>'

early_rows = [entry(link(item['url'], item['title']),
                   f'<span class="record-meta">Published {human_date(item["date"])} · {escape(item["language"])}</span><br>' +
                   escape(item['description']), element_id=item['id'])
              for item in DATA['early_videos']]

def writing(item):
    description = escape(item.get('description', ''))
    text = f'<span class="record-meta">{escape(item["date_label"])}</span>'
    if description:
        text += '<br>' + description
    links = ' · '.join(link(source['url'], source['label']) for source in item.get('extra_links', []))
    return entry(link(item['url'], item['title']), text, links, item.get('id', ''))


writing_body = '''    <section aria-labelledby="writing">
      <h2 id="writing">Writing</h2>
      <p class="section-content">More of my writing is on <a href="https://nopara73.medium.com/">Medium</a>.</p>
    </section>
'''
for category, title in [('longevity', 'Longevity'), ('bitcoin', 'Bitcoin privacy'),
                        ('value', 'Value'), ('software', 'Software')]:
    rows = [writing(item) for item in DATA['writings'] if item['category'] == category]
    writing_body += f'<section aria-labelledby="{category}"><h2 id="{category}">{title}</h2>' + entries(rows) + '</section>\n'

work_sections = []
for section in WORK['sections']:
    rows = [entry(link(item['url'], item['title']) if item.get('url') else escape(item['title']),
                  escape(item['description']),
                  ' · '.join(link(source['url'], source['label']) for source in item.get('links', [])),
                  item.get('id', ''), item.get('legacy_id', '')) for item in section['entries']]
    body = ('<p class="section-content">' + escape(section['description']) + '</p>' if section.get('description') else '') + entries(rows)
    if section.get('after'):
        after = section['after']
        body += '<p class="section-content">' + escape(after.get('prefix', '')) + link(after['url'], after['label']) + escape(after.get('suffix', '')) + '</p>'
    work_sections.append(f'<section aria-labelledby="{section["id"]}"><h2 id="{section["id"]}">{escape(section["title"])}</h2>{body}</section>')
work_body = '\n'.join(work_sections)
work_body += '\n<section aria-labelledby="early-videos"><h2 id="early-videos">Earlier videos</h2>' + entries(early_rows) + '</section>'

pages = {
    'work.html': ('Work and research', 'Work and research by Ádám Ficsór: Longevity World Cup, Immortal Combat, zkSNACKs, Wasabi Wallet, ZeroLink, WabiSabi, and TumbleBit.', work_body),
    'talks.html': ('Public speaking', 'Public speaking by Ádám Ficsór: presentations, panels, and demonstrations, with recordings and slides.', talk_body),
    'interviews.html': ('Interviews', 'Interviews, written Q&As, and reported comments from Ádám Ficsór on Bitcoin privacy and longevity.', interview_body),
    'podcast.html': ('Podcasts and conversations', 'Podcasts and conversations with Ádám Ficsór: Immortal Combat, Pursuit of Value, Bitcoin privacy conversations, and Block Digest.', podcast_body),
    'writing.html': ('Writing', 'Writing by Ádám Ficsór on Bitcoin privacy, longevity, games, and his past software work.', writing_body),
}

# Preserve the original publishers' slugs only in their exact link destinations.
MEDIUM_ARTICLE_URL = "https://nopara73.medium.com/traditional-bitcoin-mixers-6a092e59d8c2"
DOJ_APRIL_2024_URL = "https://www.justice.gov/usao-sdny/pr/founders-and-ceo-cryptocurrency-mixing-service-arrested-and-charged-money-laundering"
LINK_EXCEPTIONS = {
    Path("site/memoir/read/index.html"): f'<a href="{DOJ_APRIL_2024_URL}">',
    Path("content/archive.json"): f'"url": "{MEDIUM_ARTICLE_URL}"',
    Path("site/writing.html"): f'<a href="{MEDIUM_ARTICLE_URL}">',
}


def check_terminology(path, text):
    allowed_link = LINK_EXCEPTIONS.get(path)
    for number, line in enumerate(text.splitlines(), 1):
        if allowed_link:
            line = line.replace(allowed_link, "")
        if re.search(r"\bmix(?:ed|es|ing|ers?)?\b", unquote(unescape(line)), re.IGNORECASE):
            raise SystemExit(f"{path}:{number}: use CoinJoin or a precise description here.")


site = ROOT / "site"
rendered = {site / name: page(name, *args) for name, args in pages.items()}
for path in (ROOT / "content").glob("*.json"):
    check_terminology(path.relative_to(ROOT), path.read_text(encoding="utf-8"))
for path in site.rglob("*"):
    if path not in rendered and path.suffix.lower() in {".html", ".js", ".json", ".svg", ".xml", ".txt", ".csv"}:
        check_terminology(path.relative_to(ROOT), path.read_text(encoding="utf-8"))
for path, text in rendered.items():
    check_terminology(path.relative_to(ROOT), text)
for path, text in rendered.items():
    path.write_text(text, encoding="utf-8", newline="\n")
print(f'Rendered {len(pages)} archives: {len(DATA["talks"])} talks, {len(DATA["guest_interviews"])} guest interviews, '
      f'{len(DATA.get("written_interviews", []))} written interviews, {len(DATA.get("reported_interviews", []))} reported contributions, '
      f'{len(DATA["selected_hosted_episodes"])} hosted conversations, {len(DATA["writings"])} writings.')
