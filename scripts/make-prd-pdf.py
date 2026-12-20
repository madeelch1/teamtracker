"""Makes docs/Team-Tracker-PRD.pdf from docs/PRD.md.

Needs the GitHub CLI (turns Markdown into HTML) and Chrome or Edge (prints the PDF).
Run: python scripts/make-prd-pdf.py
Change the document version in PRD.md first.
"""
import html, json, pathlib, re, shutil, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs' / 'Team-Tracker-PRD.pdf'
BLOB = 'https://github.com/madeelch1/teamtracker/blob/main/'
BROWSERS = [
    r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', *filter(None, map(shutil.which, ['google-chrome', 'chromium', 'chrome'])),
]

STYLE = '''
@page { size: A4; margin: 20mm 18mm 20mm;
  @bottom-left { content: "Team Tracker PRD, version VERSION. Pak Angels, Cohort 12"; font: 8.5pt Geist, "Segoe UI", sans-serif; color: #5A6861 }
  @bottom-right { content: counter(page) " of " counter(pages); font: 8.5pt Geist, "Segoe UI", sans-serif; color: #5A6861 } }
@page :first { @bottom-left { content: none } @bottom-right { content: none } }
@page wide { size: A4 landscape; margin: 16mm 16mm 18mm }
* { box-sizing: border-box }
body { margin: 0; font: 10.5pt/1.5 Geist, "Segoe UI", sans-serif; color: #101A15; print-color-adjust: exact; -webkit-print-color-adjust: exact }
a { color: #0B7A43; text-decoration: none }
h1, h2, h3 { line-height: 1.2; letter-spacing: -.015em; break-after: avoid }
h2 { font-size: 18pt; margin: 26pt 0 8pt; padding-top: 10pt; border-top: 1.5pt solid #0B7A43 }
h3 { font-size: 12.5pt; margin: 16pt 0 6pt }
p, ul, ol { margin: 0 0 8pt } p { break-inside: avoid } li { margin-bottom: 3pt }
p:has(+ table), p:has(+ ul) { break-after: avoid }
table { width: 100%; border-collapse: collapse; margin: 6pt 0 12pt; font-size: 9.5pt; line-height: 1.4 }
th { text-align: left; background: #E3F3EA; font-weight: 600 }
th, td { padding: 5pt 7pt; border-bottom: .6pt solid #D5DDD8; vertical-align: top }
tr, table:not(:has(tr:nth-child(14))) { break-inside: avoid }
[id='5-technology-stack'] { break-before: page; margin-top: 0 } thead { display: table-header-group }
code { font: 9pt Consolas, monospace; background: #F1F4F2; padding: 1pt 3pt; border-radius: 3pt }
.cover { break-after: page }
.cover .top { display: flex; align-items: center; gap: 16pt; margin: 8mm 0 12mm }
.cover .top svg { width: 64pt; height: 64pt }
.event { display: inline-block; background: #0B7A43; color: #fff; font-weight: 600; font-size: 12pt; padding: 5pt 13pt; border-radius: 20pt }
.cover h1 { font-size: 38pt; margin: 0 }
.cover .kind { font-size: 17pt; margin: 4pt 0 14pt; color: #5A6861 }
.cover .version { font-size: 11.5pt; font-weight: 600; margin-bottom: 12mm }
.cover h3 { font-size: 13pt; margin-top: 8mm }
.cover td:first-child { white-space: nowrap } .cover .links thead { display: none }
.contents { break-after: page } .contents h2 { border: 0; margin-top: 0; padding: 0 }
.contents ol { list-style: none; padding: 0; columns: 1 } .contents li { margin: 0; padding: 7pt 0; border-bottom: .6pt solid #D5DDD8; font-size: 12pt }
.contents a { color: inherit }
.contents + h2, .wide + h2 { margin-top: 0 }
.wide { page: wide; break-before: page; break-after: page; text-align: center } 
.wide img { max-width: 100%; max-height: 172mm }
'''


def render(markdown: str) -> str:
    body = subprocess.run(['gh', 'api', 'markdown', '--input', '-'], input=json.dumps({'text': markdown, 'mode': 'markdown'}),
                          capture_output=True, text=True, encoding='utf-8', check=True).stdout
    # Plain headings with short IDs, so that links inside the document work
    body = re.sub(r'<div class="markdown-heading"><(h\d)[^>]*>(.*?)</\1>.*?</div>', heading, body, flags=re.S)
    return re.sub(r'(href|src)="([^"#:]+)(#[^"]*)?"', address, body)


def slug(text: str) -> str:
    return re.sub(r'[^\w\- ]', '', html.unescape(re.sub('<[^>]+>', '', text)).lower()).strip().replace(' ', '-')


def heading(m: re.Match) -> str:
    return f'<{m[1]} id="{slug(m[2])}">{m[2]}</{m[1]}>'


def address(m: re.Match) -> str:
    """Pictures come from this folder. Links go to GitHub, because the reader has only the PDF."""
    file = (ROOT / 'docs' / m[2]).resolve()
    if not file.exists():
        sys.exit(f'PRD.md points to a missing file: {m[2]}')
    return f'src="{file.as_uri()}"' if m[1] == 'src' else f'href="{BLOB}{file.relative_to(ROOT).as_posix()}{m[3] or ""}"'


def one(pattern: str, text: str) -> str:
    found = re.search(pattern, text, re.M)
    if not found:
        sys.exit(f'Not found in PRD.md: {pattern}')
    return found[1]


def page(source: str) -> str:
    opened, closed = '<!-- GitHub only: not in the PDF -->', '<!-- End of GitHub only -->'
    if source.count(opened) != source.count(closed):
        sys.exit('A GitHub only mark is not closed in PRD.md')
    source = re.sub(f'{opened}.*?{closed}\n*', '', source, flags=re.S)
    front, rest = source.split('\n## 1. ', 1)
    version = one(r'^\*\*Document version:\*\* (\S+),', front)
    date = one(r'^\*\*Document version:\*\* \S+, (.+)$', front)
    status = one(r'^(\*\*Status:\*\* .+)$', front)
    links, team = front.split('\n### Team\n')
    links = links[links.index('| | |'):]
    body = render('## 1. ' + rest)
    # Each diagram gets a page on its side. Its title is in the picture.
    body = re.sub(r'<h3[^>]*>[^<]*</h3>\s*<p[^>]*>(?:<a[^>]*>)?(<img[^>]*>)(?:</a>)?</p>', r'<section class="wide">\1</section>', body)
    contents = ''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t in re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', body))
    logo = (ROOT / 'docs/brand/logo.svg').read_text(encoding='utf-8')
    return f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>Team Tracker: product requirements, version {version}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600;700&display=block">
<style>{STYLE.replace('VERSION', version)}</style>
<section class="cover"><div class="top">{logo}<span class="event">Pak Angels, Cohort 12 Hackathon</span></div>
<h1>Team Tracker</h1><p class="kind">Product requirements document (PRD)</p><p class="version">Version {version}, {date}</p>
{render(status)}<h3>Team</h3>{render(team)}<h3>Links</h3><div class="links">{render(links)}</div></section>
<section class="contents"><h2>Contents</h2><ol>{contents}</ol></section>{body}</html>'''


def main() -> None:
    browser = next((b for b in BROWSERS if pathlib.Path(b).exists()), None) or sys.exit('Chrome or Edge is needed.')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        source = pathlib.Path(tmp, 'prd.html')
        source.write_text(page((ROOT / 'docs/PRD.md').read_text(encoding='utf-8')), encoding='utf-8')
        made = pathlib.Path(tmp, 'prd.pdf')
        subprocess.run([browser, '--headless=new', f'--user-data-dir={tmp}/profile', '--no-first-run', '--disable-gpu', '--allow-file-access-from-files',
                        '--virtual-time-budget=15000', '--no-pdf-header-footer', '--generate-pdf-document-outline', f'--print-to-pdf={made}', source.as_uri()],
                       check=True, capture_output=True, timeout=120)
        OUT.write_bytes(made.read_bytes())
    print(f'{OUT.relative_to(ROOT)}: {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
