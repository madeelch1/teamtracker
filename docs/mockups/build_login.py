"""Writes login.html, the prototype of the new login page. Run: python docs/mockups/build_login.py pictures.json"""
import json, sys
from pathlib import Path

PIC = json.loads(Path(sys.argv[1]).read_text())
ROOT = Path(__file__).resolve().parents[2]
LOGO = (ROOT / 'docs/brand/logo.svg').read_text(encoding='utf-8')
css = (ROOT / 'web/app/globals.css').read_text(encoding='utf-8').replace('@import', '/* import')
phone = lambda n, cls, alt: f'<div class="phone {cls}"><img src="{PIC[n]}" alt="{alt}"></div>'
GOOGLE = '<button class="gbtn" type="button"><span><svg viewBox="0 0 48 48" width="20" height="20"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.8-6.8C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.200l7.700 6C44.400 38 47 31.900 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-7.900-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-5 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-7.900 6.200C6.500 42.600 14.600 48 24 48z"/></svg></span>Continue with Google</button>'
FORM = f'''<section><span class="brand">{LOGO.replace("<svg ", '<svg width="44" height="44" ', 1)}Team Tracker</span>
<h1>Know where your team is, without calling.</h1><p>Live location, routes, stops and hours for every rider.</p>
<div class="signin"><h2>Sign in or create your team</h2>{GOOGLE}<p class="note">New here? Your first sign-in makes a team of your own.</p></div>
<div class="rider"><p><b>Are you a rider?</b> Get the app and join with your codes.</p><a class="button" href="#">Download the Android app</a></div>
<a href="#">See the live demo</a><p class="note">Team Tracker is in beta until 18 January 2027. During that time, some rides are shown publicly on the live demo. New teams are private unless their owner shares them. <a href="#">Privacy</a></p></section>'''
A = f'''<main class="welcome va"><div class="show"><div class="desk"><p class="who">The owner's website</p><img src="{PIC['web-map']}" alt="The owner's website with a rider's route on the map"></div>{phone('app-work', 'front', "The rider's app while on duty")}
<p class="who two">The rider's app</p></div>{FORM}</main>'''
B = f'''<main class="welcome vb" hidden><div class="show">{phone('app-hours', 'left', "The rider's hours this week")}{phone('app-work', 'mid', "The rider's app while on duty")}{phone('app-off', 'right', "The rider's app before duty")}
<p class="who">One app for riders. Start duty, break, end duty.</p></div>{FORM}</main>'''
NEW = '''
.bar0{position:sticky;z-index:9;top:0;display:flex;align-items:center;justify-content:center;gap:4px;height:50px;background:#101a15;color:#8fa79b;font-size:14px}.bar0 span{margin-right:10px}main.welcome{min-height:calc(100dvh - 50px)}
.bar0 button{border:0;background:none;color:#cfe0d7;min-height:38px;border-radius:12px}.bar0 button[aria-pressed=true]{background:#fff;color:#101a15}
[hidden]{display:none!important}
.gbtn{display:flex;align-items:center;gap:14px;min-height:54px;padding:0 26px 0 6px;border:0;border-radius:30px;background:#1a73e8;color:#fff;font-size:17px;font-weight:500}.gbtn:hover{background:#1765cc}.gbtn span{width:42px;height:42px;border-radius:50%;background:#fff;display:grid;place-items:center}
.show{--ph:min(17vw,250px,calc((100dvh - 50px)*.36));position:sticky;top:50px;overflow:hidden;height:calc(100dvh - 50px)}
.phone{box-sizing:border-box;border:9px solid var(--ink);border-radius:38px;overflow:hidden;background:var(--ink);box-shadow:0 18px 50px rgba(16,26,21,.28)}.phone img{display:block;width:100%;border-radius:28px}
.va .show{background:var(--mint)}
.va .desk{position:absolute;left:9%;top:50%;width:max(112%,900px);transform:translateY(-56%)}.va .desk img{display:block;width:100%;border:1px solid #c9d2cd;border-radius:18px;box-shadow:0 18px 50px rgba(16,26,21,.16)}.va .desk .who{margin-bottom:10px}
.va .front{position:absolute;left:9%;bottom:6%;width:var(--ph)}
.who{font-size:14px;font-weight:600;color:var(--deep)}.va .two{position:absolute;left:calc(9% + var(--ph) + 18px);bottom:7%}
.vb .show{background:var(--deep);display:grid;place-content:center;justify-items:center;gap:30px}
.vb .phone{grid-area:1/1;width:var(--ph)}.vb .left{transform:translateX(-72%) rotate(-5deg) scale(.88)}.vb .right{transform:translateX(72%) rotate(5deg) scale(.88)}.vb .mid{z-index:1;border-color:#000;box-shadow:0 20px 60px rgba(0,0,0,.45)}
.vb .who{grid-row:2;color:#bfdacd;font-size:17px;font-weight:500}
@media(max-width:900px){
.show{position:relative;top:0;height:300px}
.va .desk{left:auto;right:-34%;top:44px;width:118%;transform:none}.va .front{width:148px;left:24px;top:28px;bottom:auto;border-width:6px;border-radius:26px}.va .front img{border-radius:20px}.va .who{display:none}
.vb .show{height:320px;place-content:start center;padding-top:26px}.vb .phone{width:150px;border-width:6px;border-radius:26px}.vb .phone img{border-radius:20px}.vb .who{display:none}}
'''
Path(__file__).with_name('login.html').write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Login page prototype, Team Tracker</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap"><style>:root{{--font:Geist}}{css}{NEW}</style></head><body><div class="bar0" role="group" aria-label="Version"><span>Prototype</span><button type="button" aria-pressed="true">A: website and app</button><button type="button" aria-pressed="false">B: app only</button></div>{A}{B}
<script>const b=[...document.querySelectorAll('.bar0 button')],m=[...document.querySelectorAll('main')],pick=(n)=>b.forEach((x,i)=>{{x.setAttribute('aria-pressed',i===n);m[i].hidden=i!==n}});b.forEach((x,i)=>x.onclick=()=>pick(i));if(location.hash==='#b')pick(1)</script></body></html>''', encoding='utf-8', newline='\n')
