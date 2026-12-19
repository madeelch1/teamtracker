"""Writes index.html next to this file. Run: python docs/mockups/build.py"""
from pathlib import Path

STREETS = '''<rect width="640" height="560" fill="#E8EDE9"/>
<path d="M0 430 C120 400 200 470 330 440 S560 380 640 410 L640 470 C560 440 450 500 330 500 S120 460 0 490Z" fill="#C9DCE6"/>
<rect x="395" y="70" width="130" height="95" rx="8" fill="#D3E5D5"/><rect x="60" y="250" width="90" height="80" rx="8" fill="#D3E5D5"/>
<g stroke="#fff" fill="none" stroke-width="7"><path d="M0 120H640M0 215H640M0 350H640M0 530H640M90 0V560M190 0V560M300 0V560M380 0V560M560 0V560"/></g>
<g stroke="#fff" fill="none" stroke-width="14"><path d="M0 50L640 300M240 560L470 0"/></g>'''
ROUTE = '''<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M90 480V350H190V215H300" stroke="#fff" stroke-width="10"/><path d="M300 215H380V120H470" stroke="#fff" stroke-width="10"/>
<path d="M90 480V350H190V215H300" stroke="#1D4ED8" stroke-width="5"/><path d="M300 215H380V120H470" stroke="#1D4ED8" stroke-width="5"/>
<path d="M470 120H560V190" stroke="#55635B" stroke-width="4" stroke-dasharray="2 10"/>
<path d="M560 190V350H500" stroke="#fff" stroke-width="10"/><path d="M560 190V350H500" stroke="#1D4ED8" stroke-width="5"/></g>
<g font-family="Fira Sans,sans-serif" font-size="14" font-weight="700" text-anchor="middle">
<circle cx="90" cy="480" r="8" fill="#fff" stroke="#14211B" stroke-width="4"/>
<circle cx="300" cy="215" r="14" fill="#14211B" stroke="#fff" stroke-width="3"/><text x="300" y="220" fill="#fff">1</text></g>'''

def marker(x, y, name, color, shape='dot', anchor='start'):
    w = 22 + len(name) * 8.2
    left = x + 16 if anchor == 'start' else x - 16 - w
    icon = (f'<circle cx="{x}" cy="{y}" r="10" fill="{color}" stroke="#fff" stroke-width="3"/>' if shape == 'dot'
            else f'<path d="M{x} {y-13}L{x+13} {y+10}H{x-13}Z" fill="{color}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>')
    return (f'{icon}<rect x="{left}" y="{y-14}" width="{w}" height="28" rx="6" fill="#fff" stroke="#DCE3DE"/>'
            f'<text x="{left+w/2}" y="{y+5}" text-anchor="middle" font-family="Fira Sans,sans-serif" font-size="14" font-weight="500" fill="#14211B">{name}</text>')

OTHERS = marker(190, 85, 'Markhor', '#0B7A43') + marker(380, 450, 'Chinar', '#A34A00', 'tri')
LIVE = marker(500, 350, 'Falcon', '#0B7A43', anchor='end')
MAP = f'<svg class="map" viewBox="0 0 640 560" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sample map with Falcon\'s journey">{STREETS}{ROUTE}{OTHERS}{LIVE}</svg>'
MAP_SMALL = f'<svg class="map" viewBox="40 60 560 440" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sample map with Falcon\'s journey">{STREETS}{ROUTE}{LIVE}</svg>'

def status(kind):
    return {'on': '<span class="st on"><i></i>On duty</span>', 'no': '<span class="st no"><i></i>No signal</span>',
            'off': '<span class="st off"><i></i>Off duty</span>'}[kind]

def rider(name, kind, note, sel=False):
    return f'<li class="rider{" sel" if sel else ""}"><b>{name}</b>{status(kind)}<small>{note}</small></li>'

TIMELINE = '''<ol class="tl">
<li class="start"><time>09:05</time><b>Start duty</b></li>
<li class="trip"><time>09:05</time><b>Trip</b><span>38 min</span><em>12.4 km</em></li>
<li class="stop"><time>09:43</time><b>Stop 1</b><span>27 min</span></li>
<li class="trip"><time>10:10</time><b>Trip</b><span>21 min</span><em>6.1 km</em></li>
<li class="gap"><time>10:31</time><b>No data</b><span>9 min</span></li>
<li class="trip"><time>10:40</time><b>Trip</b><span>12 min</span><em>4.2 km</em></li>
<li class="now"><time>10:52</time><b>Now</b></li></ol>'''
TOTALS = '<dl class="totals"><div><dt>Distance (est.)</dt><dd>22.7 km</dd></div><div><dt>Riding</dt><dd>1 h 11 min</dd></div><div><dt>Stopped</dt><dd>27 min</dd></div></dl>'

def phone(body, caption, note):
    return f'<figure class="ph"><div class="screen">{body}</div><figcaption><b>{caption}</b>{note}</figcaption></figure>'

JOIN = '''<div class="app"><h4>Join your team</h4><p>Team Tracker records where you go <b>only while you are on duty</b>.</p>
<p class="warn">For this hackathon, the map is public. People see your code name, not your real name.</p>
<label class="chk"><i>&#10003;</i>I agree to be tracked on duty</label>
<label>Team code<span class="in">K7MPQ4</span></label><label>Rider code<span class="in">482 913</span></label><span class="btn big">Join team</span></div>'''
OFF = '''<div class="app c"><h4>Falcon</h4><p class="state">Off duty</p><p>Your location is not being recorded.</p><span class="round go">Start duty</span><p class="sync ok">All synced</p><u>Help</u></div>'''
ON = '''<div class="app c"><h4>Falcon</h4><p class="state on">On duty</p><p class="clock">1 h 47 min</p><span class="round end">End duty</span><p class="sync ok">All synced</p><p class="hint">You can lock the phone or use other apps.</p></div>'''
OFFLINE = '''<div class="app c"><h4>Falcon</h4><p class="state on">On duty</p><p class="clock">2 h 05 min</p><span class="round end">End duty</span><p class="sync wait">No internet. 42 points saved on this phone.</p><p class="hint">They will be sent when you are back online.</p></div>'''
NOTIF = '''<div class="lock"><p class="lt">10:52</p><div class="nt"><b>Team Tracker</b><span>On duty. Recording your location.</span></div></div>'''

def flow(title, who, steps):
    items = ''.join(f'<li><span class="who {a}">{who[a]}</span><p>{t}</p></li>' for a, t in steps)
    return f'<section class="flow"><h3>{title}</h3><ol>{items}</ol></section>'
WHO = {'o': 'Owner', 'r': 'Rider', 's': 'System', 'v': 'Anyone'}
FLOWS = (
    flow('Add a rider', WHO, [('o', 'Opens /admin and enters the admin password.'), ('o', 'Types a code name and clicks <b>Add rider</b>.'), ('s', 'Creates a 6-digit rider code and a ready message.'), ('o', 'Copies the message into WhatsApp.')]) +
    flow('Join, once', WHO, [('r', 'Opens the link and installs the app.'), ('r', 'Agrees, then enters the team code and rider code.'), ('s', 'Links this phone to the rider. The code cannot be used again.'), ('r', 'Sees the <b>Start duty</b> button.')]) +
    flow('Work a shift', WHO, [('r', 'Taps <b>Start duty</b> and puts the phone away.'), ('s', 'Saves a point about every 15 seconds while moving.'), ('s', 'Sends them about every 30 seconds. With no internet, keeps them, even until the next day.'), ('r', 'Taps <b>End duty</b>. Recording stops.')]) +
    flow('See a journey', WHO, [('v', 'Opens /demo. No login.'), ('v', 'Clicks a rider and picks a date.'), ('s', 'Works out trips, stops, distance and gaps.'), ('v', 'Sees the path on the map and the timeline beside it.')]))

CSS = '''
:root{--ink:#14211B;--muted:#55635B;--line:#DCE3DE;--surf:#F3F6F4;--green:#0B7A43;--blue:#1D4ED8;--amber:#A34A00;--red:#B42318}
*{box-sizing:border-box;margin:0}body{font:16px/1.5 "Fira Sans",system-ui,sans-serif;color:var(--ink);background:var(--surf);font-variant-numeric:tabular-nums}
main{max-width:1200px;margin:auto;padding:40px 20px 80px}h1{font-size:34px;line-height:1.15;font-weight:700}h2{font-size:24px;margin:64px 0 4px}h3{font-size:18px;margin-bottom:14px}
.lead{color:var(--muted);max-width:65ch;margin-top:8px}h2+p{color:var(--muted);max-width:65ch;margin-bottom:20px}ul,ol{list-style:none;padding:0}small{color:var(--muted);font-size:13px}
.scroll{overflow-x:auto}.win{background:#fff;border:1px solid var(--line);border-radius:10px;overflow:hidden}.url{padding:8px 16px;border-bottom:1px solid var(--line);color:var(--muted);font-size:13px}
.dash{min-width:1040px;display:grid;grid-template-columns:230px 1fr 310px;height:600px}.dash aside{padding:18px 16px}.dash aside:first-child{border-right:1px solid var(--line)}.dash aside:last-child{border-left:1px solid var(--line)}
.map{width:100%;height:100%;display:block}.brand{font-weight:700;font-size:18px;margin-bottom:16px}.rider{display:grid;grid-template-columns:1fr auto;padding:12px;border-radius:6px;border:1px solid transparent}.rider small{grid-column:1/-1}.rider.sel{border-color:var(--blue);background:#EEF3FF}
.st{font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:6px}.st i{width:10px;height:10px;border-radius:50%;background:currentColor}.st.on{color:var(--green)}.st.no{color:var(--amber)}.st.no i{border-radius:0;clip-path:polygon(50% 0,100% 100%,0 100%)}.st.off{color:var(--muted)}.st.off i{background:none;border:2px solid}
.head{display:flex;justify-content:space-between;align-items:center}.head b{font-size:20px}.date{border:1px solid var(--line);border-radius:6px;padding:8px 12px;margin:12px 0;display:flex;justify-content:space-between}
.totals{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;gap:8px;padding:12px 0;border-block:1px solid var(--line);margin-bottom:14px}.totals dt{font-size:12px;color:var(--muted)}.totals dd{margin:0;font-weight:700;font-size:16px;white-space:nowrap}
.tl li{display:grid;grid-template-columns:46px 1fr auto;column-gap:36px;position:relative;padding-bottom:14px;min-height:40px}.tl li.trip{min-height:54px}.tl time{color:var(--muted);font-size:14px}.tl em{grid-column:2;font-style:normal;color:var(--muted);font-size:14px}.tl b{font-weight:500}.tl .stop b,.tl .now b,.tl .start b{font-weight:700}
.tl li:before{content:"";position:absolute;left:58px;top:10px;bottom:-10px;border-left:4px solid var(--blue)}.tl .gap:before{border-left:4px dotted #8A978F}.tl .stop:before{border-color:var(--ink)}.tl .now:before{display:none}
.tl .start:after,.tl .stop:after,.tl .now:after{content:"";position:absolute;left:52px;top:4px;width:16px;height:16px;border-radius:50%;background:var(--ink);border:3px solid #fff;outline:1px solid var(--line)}.tl .start:after{background:#fff;border-color:var(--ink);outline:0}.tl .now:after{background:var(--green)}
.phones{display:flex;flex-wrap:wrap;gap:32px 24px}.ph{width:270px}.screen{height:540px;border:8px solid var(--ink);border-radius:30px;overflow:hidden;background:#fff}figcaption{margin-top:12px;font-size:14px;color:var(--muted)}figcaption b{display:block;color:var(--ink);font-size:16px}
.app{padding:26px 20px;height:100%;display:flex;flex-direction:column;gap:12px;font-size:15px}.app h4{font-size:22px}.app.c{align-items:center;text-align:center}.app label{font-size:14px;font-weight:500}.in{display:block;border:1px solid #8A978F;border-radius:6px;padding:9px 12px;font-size:19px;letter-spacing:.08em;margin-top:3px}
.warn{background:#FFF4E5;color:#6B3200;padding:9px 11px;border-radius:6px;font-size:13.5px}.chk{display:flex;align-items:center;gap:10px}.chk i{font-style:normal;background:var(--green);color:#fff;width:24px;height:24px;border-radius:6px;display:grid;place-items:center;flex:none}
.btn{background:var(--green);color:#fff;font-weight:500;border-radius:6px;padding:10px 16px;display:inline-block;text-align:center}.btn.big{padding:13px;font-size:17px;margin-top:auto}.btn.alt{background:#fff;color:var(--ink);border:1px solid #8A978F}.btn.del{background:#fff;color:var(--red);border:1px solid var(--red)}
.state{font-size:18px;font-weight:700;color:var(--muted)}.state.on{color:var(--green)}.clock{font-size:26px;font-weight:700}.round{width:176px;height:176px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:24px;font-weight:700;margin:auto 0}.go{background:var(--green)}.end{background:var(--red)}.sync{font-weight:500;font-size:14.5px}.ok{color:var(--green)}.wait{color:var(--amber)}.hint{font-size:13.5px;color:var(--muted)}
.lock{height:100%;background:#24352C;color:#fff;padding:70px 14px;text-align:center}.lt{font-size:56px;font-weight:500;line-height:1}.nt{background:#fff;color:var(--ink);border-radius:10px;text-align:left;padding:12px 14px;margin-top:60px;font-size:14px}.nt b,.nt span{display:block}
.mini{height:100%;display:flex;flex-direction:column}.mini .m{height:190px;flex:none}.mini .b{padding:14px}.mini .totals{gap:4px}.mini .totals dd{font-size:14px}.mini .totals dt{font-size:11px}.mini .tl li{font-size:14px;padding-bottom:6px;min-height:32px}
.two{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:24px;align-items:start}.pad{padding:22px}.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 0;border-top:1px solid var(--line)}.row b{min-width:90px}.row .st{margin-right:auto}.add{display:flex;gap:8px;margin:14px 0 18px;flex-wrap:wrap}.add .in{flex:1;min-width:150px;margin:0;font-size:16px;letter-spacing:0}
.msg{white-space:pre-line;background:var(--surf);border:1px solid var(--line);border-radius:6px;padding:14px;margin:12px 0}.done{border-color:var(--green)}.steps{counter-reset:s}.steps li{counter-increment:s;padding:8px 0 8px 34px;position:relative}.steps li:before{content:counter(s);position:absolute;left:0;font-weight:700;color:var(--green)}
.flows{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px}.flow{background:#fff;border:1px solid var(--line);border-radius:10px;padding:20px}.flow li{position:relative;padding:0 0 20px 22px}.flow li:before{content:"";position:absolute;left:5px;top:10px;bottom:-10px;border-left:3px solid var(--blue)}.flow li:last-child:before{display:none}.flow li:after{content:"";position:absolute;left:0;top:6px;width:13px;height:13px;border-radius:50%;background:var(--ink)}.who{font-size:13px;font-weight:700}.who.o{color:var(--blue)}.who.r{color:var(--green)}.who.s{color:var(--muted)}.who.v{color:var(--amber)}.flow p{font-size:15px}
@media(max-width:900px){.two{grid-template-columns:minmax(0,1fr)}.flows{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.flows{grid-template-columns:minmax(0,1fr)}.ph{width:100%;max-width:300px;margin:auto}}
'''
HTML = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Team Tracker mock screens</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fira+Sans:wght@400;500;700&display=swap"><style>{CSS}</style></head><body><main>
<h1>Team Tracker mock screens</h1><p class="lead">Pictures of what we will build, with made-up riders and a drawn sample map. The real site will use a street map.</p>
<h2>Dashboard</h2><p>Public at /demo. Pick a rider on the left, see the path on the map and the same journey as a timeline on the right.</p>
<div class="scroll"><div class="win dashwin"><div class="url">/demo</div><div class="dash"><aside><p class="brand">Team Tracker</p><ul>
{rider('Falcon','on','Updated 12 seconds ago',True)}{rider('Markhor','on','Updated 20 seconds ago')}{rider('Chinar','no','Last seen 10:21, 31 min ago')}{rider('Ravi','off','Last duty ended yesterday')}</ul></aside>
<div>{MAP}</div><aside><div class="head"><b>Falcon</b>{status('on')}</div><div class="date"><span>Today, 20 Dec 2026</span><span>Change</span></div>{TOTALS}{TIMELINE}</aside></div></div></div>
<h2>Rider app</h2><p>The rider enters the codes once. After that there is one button.</p><div class="phones">
{phone(JOIN,'Join','Shown once, after installing.')}{phone(OFF,'Off duty','Nothing is recorded.')}{phone(ON,'On duty','Recording, even with the screen locked.')}{phone(OFFLINE,'No internet','Work continues. Nothing is lost.')}{phone(NOTIF,'Phone locked','Android requires this notice while tracking.')}
{phone(f'<div class="mini"><div class="m">{MAP_SMALL}</div><div class="b"><div class="head"><b>Falcon</b>{status("on")}</div>{TOTALS}{TIMELINE}</div></div>','Dashboard on a phone','The website, for an owner who is out.')}</div>
<h2>Manage riders</h2><p>At /admin, behind the admin password. Adding a rider gives you a message to paste into WhatsApp.</p>
<div class="two"><div class="win"><div class="url">/admin</div><div class="pad"><h3>Riders</h3><p>Team code: <b>K7MPQ4</b></p><div class="add"><span class="in">Falcon</span><span class="btn">Add rider</span></div>
{''.join(f'<div class="row"><b>{n}</b>{status(k)}<span class="btn alt">New code</span><span class="btn del">Remove</span></div>' for n,k in [('Markhor','on'),('Chinar','no'),('Ravi','off')])}</div></div>
<div class="win done"><div class="pad"><h3>Falcon added</h3><p>Send this message to the rider. The rider code is shown only once.</p><div class="msg">Install Team Tracker: [link to /get-app]
Team code: K7MPQ4
Rider code: 482 913</div><span class="btn">Copy message</span></div></div></div>
<h2>Get the app</h2><p>At /get-app. This is the link in the WhatsApp message.</p>
<div class="win"><div class="url">/get-app</div><div class="pad two"><div><h3>Install Team Tracker</h3><ol class="steps"><li>Tap <b>Download for Android</b>.</li><li>Open the file. If Android asks, allow installs from this source.</li><li>Open the app and enter your two codes.</li><li>Allow location when asked, then tap <b>Start duty</b>.</li></ol></div><div><span class="btn big">Download for Android</span><p style="margin-top:10px"><small>Android 7 or newer. Not available for iPhone.</small></p></div></div></div>
<h2>Workflows</h2><p>The four things people do, and who does each step.</p><div class="flows">{FLOWS}</div></main></body></html>'''
Path(__file__).with_name('index.html').write_text(HTML, encoding='utf-8', newline='\n')
