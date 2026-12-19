"""Writes index.html next to this file. Run: python docs/mockups/build.py"""
from pathlib import Path

STREETS = '''<rect y="-200" width="640" height="1000" fill="#E8EDE9"/>
<path d="M0 430 C120 400 200 470 330 440 S560 380 640 410 L640 470 C560 440 450 500 330 500 S120 460 0 490Z" fill="#C9DCE6"/>
<rect x="395" y="70" width="130" height="95" rx="8" fill="#D3E5D5"/><rect x="60" y="250" width="90" height="80" rx="8" fill="#D3E5D5"/>
<g stroke="#fff" fill="none" stroke-width="7"><path d="M0 120H640M0 215H640M0 350H640M0 530H640M0 20H640M0 620H640M90 -200V800M190 -200V800M300 -200V800M380 -200V800M560 -200V800"/></g>
<g stroke="#fff" fill="none" stroke-width="14"><path d="M0 50L640 300M145 800L552 -200"/></g>'''
SOLID = ['M90 480V350H190V215H300V120H380', 'M470 120H560V350H300V530H190']
STOPS = [(190, 350), (300, 215), (380, 120), (560, 215), (440, 350)]
ROUTE = ('<g fill="none" stroke-linecap="round" stroke-linejoin="round">'
    + ''.join(f'<path d="{d}" stroke="#fff" stroke-width="9"/><path d="{d}" stroke="#1D4ED8" stroke-width="4"/>' for d in SOLID)
    + '<path d="M380 120H470" stroke="#55635B" stroke-width="4" stroke-dasharray="1 9"/></g>'
    + '<g font-family="Fira Sans,sans-serif" font-size="13" font-weight="700" text-anchor="middle">'
    + '<circle cx="90" cy="480" r="7" fill="#fff" stroke="#14211B" stroke-width="3"/><rect x="183" y="523" width="14" height="14" rx="2" fill="#14211B" stroke="#fff" stroke-width="2"/>'
    + ''.join(f'<circle cx="{x}" cy="{y}" r="12" fill="#14211B" stroke="#fff" stroke-width="2.5"/><text x="{x}" y="{y+4.5}" fill="#fff">{n}</text>' for n, (x, y) in enumerate(STOPS, 1))
    + '</g>')

def marker(x, y, name, color, shape='dot', anchor='start'):
    w = 22 + len(name) * 8.2
    left = x + 16 if anchor == 'start' else x - 16 - w
    icon = (f'<circle cx="{x}" cy="{y}" r="10" fill="{color}" stroke="#fff" stroke-width="3"/>' if shape == 'dot'
            else f'<path d="M{x} {y-13}L{x+13} {y+10}H{x-13}Z" fill="{color}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>')
    return (f'{icon}<rect x="{left}" y="{y-14}" width="{w}" height="28" rx="6" fill="#fff" stroke="#DCE3DE"/>'
            f'<text x="{left+w/2}" y="{y+5}" text-anchor="middle" font-family="Fira Sans,sans-serif" font-size="14" font-weight="500" fill="#14211B">{name}</text>')

OTHERS = marker(90, 85, 'Markhor', '#0B7A43') + marker(440, 455, 'Chinar', '#A34A00', 'tri')
MAP = f'<svg class="map" viewBox="20 -115 610 775" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sample map with Falcon\'s journey">{STREETS}{ROUTE}{OTHERS}</svg>'
MAP_SMALL = f'<svg class="map" viewBox="50 70 550 490" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sample map with Falcon\'s journey">{STREETS}{ROUTE}</svg>'

def status(kind):
    return {'on': '<span class="st on"><i></i>On duty</span>', 'no': '<span class="st no"><i></i>No signal</span>',
            'off': '<span class="st off"><i></i>Off duty</span>'}[kind]

def rider(name, kind, note, sel=False):
    return f'<li class="rider{" sel" if sel else ""}"><b>{name}</b>{status(kind)}<small>{note}</small></li>'

DAY = [('trip', '08:55', '37 min', '11.8 km'), ('stop', '09:32', '22 min', '09:54'), ('trip', '09:54', '47 min', '14.2 km'),
       ('stop', '10:41', '45 min', '11:26'), ('trip', '11:26', '42 min', '9.6 km'), ('stop', '12:08', '1 h 12 min', '13:20'),
       ('gap', '13:20', '9 min', ''), ('trip', '13:29', '46 min', '12.9 km'), ('stop', '14:15', '25 min', '14:40'),
       ('trip', '14:40', '58 min', '17.3 km'), ('stop', '15:38', '42 min', '16:20'), ('trip', '16:20', '1 h 25 min', '20.6 km')]

def timeline():
    out, n = '<li class="start"><time>08:55</time><b>Start duty</b></li>', 0
    for kind, at, long, extra in DAY:
        if kind == 'stop':
            n += 1
            out += f'<li class="stop"><time>{at}</time><b>Stop {n}</b><span>{long}</span><em>Left at {extra}</em></li>'
        elif kind == 'trip':
            out += f'<li class="trip"><time></time><em>{extra}</em><span>{long}</span></li>'
        else:
            out += f'<li class="gap"><time></time><em>No data</em><span>{long}</span></li>'
    return f'<ol class="tl">{out}<li class="finish"><time>17:45</time><b>End duty</b></li></ol>'

TIMELINE = timeline()
TOTALS = ('<div class="sum"><p><strong>86.4 km</strong> <span>53.7 miles, estimated</span></p>'
          '<dl class="totals"><div><dt>On duty</dt><dd>8 h 50 min</dd></div><div><dt>Riding</dt><dd>5 h 15 min</dd></div><div><dt>5 stops</dt><dd>3 h 26 min</dd></div></dl></div>')

def phone(body, caption, note):
    return f'<figure class="ph"><div class="screen">{body}</div><figcaption><b>{caption}</b>{note}</figcaption></figure>'

TEAM = '<header><span><b>Karachi Riders</b><small>Team code</small></span><code>K7MPQ4</code></header>'
def duty(state, cls, clock, button, bcls, note, ncls=''):
    return (f'<div class="app">{TEAM}<div class="mid"><p class="nm">Falcon</p><p class="clock">{clock}</p><p class="state {cls}"><i></i>{state}</p></div>'
            f'<p class="sync {ncls}">{note}</p><span class="pill {bcls}">{button}</span></div>')
JOIN = '''<div class="app"><h4>Join your team</h4><label>Team code<span class="in">K7MPQ4</span></label><label>Rider code<span class="in">482 913</span></label>
<p class="fine">Your location is recorded only while you are on duty. For this hackathon the map is public and shows your code name.</p><label class="chk"><i>&#10003;</i>I agree</label><span class="pill go">Join</span></div>'''
OFF = duty('Off duty', '', '0:00', 'Start duty', 'go', 'All synced')
ON = duty('On duty since 08:55', 'on', '1:47', 'End duty', 'end', 'All synced')
OFFLINE = duty('On duty since 08:55', 'on', '4:26', 'End duty', 'end', 'No internet. 42 points saved.', 'wait')
ENDED = duty('Duty ended at 17:45', '', '8:50', 'Start duty', 'go', 'All synced')
NOTIF = '''<div class="lock"><p class="lt">10:42</p><div class="nt"><b>Team Tracker</b><span>On duty. Recording your location.</span></div></div>'''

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
.dash{min-width:1040px;display:grid;grid-template-columns:230px 1fr 310px;height:780px}.dash aside{padding:18px 16px}.dash aside:first-child{border-right:1px solid var(--line)}.dash aside:last-child{border-left:1px solid var(--line)}
.map{width:100%;height:100%;display:block}.brand{font-weight:700;font-size:18px;margin-bottom:16px;line-height:1.3}.brand small{display:block;font-weight:400}.rider{display:grid;grid-template-columns:1fr auto;padding:12px;border-radius:6px;border:1px solid transparent}.rider small{grid-column:1/-1}.rider.sel{border-color:var(--blue);background:#EEF3FF}
.st{font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:6px}.st i{width:10px;height:10px;border-radius:50%;background:currentColor}.st.on{color:var(--green)}.st.no{color:var(--amber)}.st.no i{border-radius:0;clip-path:polygon(50% 0,100% 100%,0 100%)}.st.off{color:var(--muted)}.st.off i{background:none;border:2px solid}
.head{display:flex;justify-content:space-between;align-items:center}.head b{font-size:20px}.date{border:1px solid var(--line);border-radius:6px;padding:8px 12px;margin:12px 0;display:flex;justify-content:space-between}
.totals{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;gap:8px;padding:12px 0;border-block:1px solid var(--line);margin-bottom:14px}.totals dt{font-size:12px;color:var(--muted)}.totals dd{margin:0;font-weight:700;font-size:16px;white-space:nowrap}
.sum strong{font-size:30px;line-height:1.2}.sum p span{color:var(--muted);font-size:14px}.totals{border-top:0!important;padding-top:6px!important}
.tl li{display:grid;grid-template-columns:42px 1fr auto;column-gap:38px;position:relative;padding-bottom:10px;font-size:15px}.tl time{color:var(--muted);font-size:14px}.tl em{font-style:normal;color:var(--muted);font-size:14px}.tl .stop em{grid-column:2/-1}.tl .trip span,.tl .gap span{color:var(--muted);font-size:14px}
.tl li:before{content:"";position:absolute;left:59px;top:10px;bottom:-12px;border-left:3px solid var(--blue)}.tl .gap:before{border-left:3px dotted #8A978F}.tl .stop:before{border-color:var(--ink)}.tl .finish:before{display:none}
.tl .start:after,.tl .stop:after,.tl .finish:after{content:"";position:absolute;left:53px;top:4px;width:15px;height:15px;border-radius:50%;background:var(--ink);border:3px solid #fff}.tl .start:after{background:#fff;border-color:var(--ink)}.tl .finish:after{border-radius:3px}
.phones{display:flex;flex-wrap:wrap;gap:32px 24px}.ph{width:270px}.screen{height:540px;border:6px solid var(--ink);border-radius:30px;overflow:hidden;background:#fff}figcaption{margin-top:12px;font-size:14px;color:var(--muted)}figcaption b{display:block;color:var(--ink);font-size:16px}
.app{padding:20px;height:100%;display:flex;flex-direction:column;gap:14px;font-size:15px}.app h4{font-size:22px;font-weight:500;margin-top:14px}.app label{font-size:13px;color:var(--muted)}.in{display:block;color:var(--ink);border:1px solid #8A978F;border-radius:6px;padding:9px 12px;font-size:18px;letter-spacing:.08em;margin-top:3px}
.app header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);padding-bottom:12px}.app header b,.app header small{display:block;line-height:1.35}.app header small{font-size:12px}.app code{font:500 16px "Fira Sans",sans-serif;letter-spacing:.06em}
.mid{margin:auto 0;text-align:center}.nm{font-size:17px;color:var(--muted)}.clock{font-size:60px;line-height:1.15;font-weight:400}.state{font-size:15px;color:var(--muted);display:inline-flex;align-items:center;gap:7px}.state i{width:9px;height:9px;border-radius:50%;border:2px solid}.state.on{color:var(--green)}.state.on i{background:currentColor}
.sync{text-align:center;font-size:13.5px;color:var(--muted)}.wait{color:var(--amber);font-weight:500}.pill{align-self:center;min-width:132px;height:48px;border-radius:24px;display:grid;place-items:center;font-weight:500;font-size:16px;padding:0 24px;margin-bottom:10px}.pill.go{background:var(--green);color:#fff}.pill.end{border:1.5px solid var(--red);color:var(--red)}
.fine{font-size:13.5px;color:var(--muted)}.app .chk{display:flex;align-items:center;gap:10px;color:var(--ink);font-size:15px}.chk i{font-style:normal;background:var(--green);color:#fff;width:24px;height:24px;border-radius:6px;display:grid;place-items:center;flex:none}.app .chk+.pill{margin-top:auto}
.btn{background:var(--green);color:#fff;font-weight:500;border-radius:6px;padding:10px 16px;display:inline-block;text-align:center}.btn.big{padding:13px;font-size:17px}.btn.alt{background:#fff;color:var(--ink);border:1px solid #8A978F}.btn.del{background:#fff;color:var(--red);border:1px solid var(--red)}
.lock{height:100%;background:#24352C;color:#fff;padding:70px 14px;text-align:center}.lt{font-size:56px;font-weight:500;line-height:1}.nt{background:#fff;color:var(--ink);border-radius:10px;text-align:left;padding:12px 14px;margin-top:60px;font-size:14px}.nt b,.nt span{display:block}
.mini{height:100%;display:flex;flex-direction:column}.mini .m{height:190px;flex:none}.mini .b{padding:14px}.mini .totals{gap:4px}.mini .totals dd{font-size:14px}.mini .totals dt{font-size:11px}.mini .tl li{font-size:14px;padding-bottom:6px}.mini .sum strong{font-size:24px}
.two{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:24px;align-items:start}.pad{padding:22px}.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 0;border-top:1px solid var(--line)}.row b{min-width:90px}.row .st{margin-right:auto}.add{display:flex;gap:8px;margin:14px 0 18px;flex-wrap:wrap}.add .in{flex:1;min-width:150px;margin:0;font-size:16px;letter-spacing:0}
.msg{white-space:pre-line;background:var(--surf);border:1px solid var(--line);border-radius:6px;padding:14px;margin:12px 0}.done{border-color:var(--green)}.steps{counter-reset:s}.steps li{counter-increment:s;padding:8px 0 8px 34px;position:relative}.steps li:before{content:counter(s);position:absolute;left:0;font-weight:700;color:var(--green)}
.flows{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px}.flow{background:#fff;border:1px solid var(--line);border-radius:10px;padding:20px}.flow li{position:relative;padding:0 0 20px 22px}.flow li:before{content:"";position:absolute;left:5px;top:10px;bottom:-10px;border-left:3px solid var(--blue)}.flow li:last-child:before{display:none}.flow li:after{content:"";position:absolute;left:0;top:6px;width:13px;height:13px;border-radius:50%;background:var(--ink)}.who{font-size:13px;font-weight:700}.who.o{color:var(--blue)}.who.r{color:var(--green)}.who.s{color:var(--muted)}.who.v{color:var(--amber)}.flow p{font-size:15px}
@media(max-width:900px){.two{grid-template-columns:minmax(0,1fr)}.flows{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.flows{grid-template-columns:minmax(0,1fr)}.ph{width:100%;max-width:300px;margin:auto}}
'''
HTML = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Team Tracker mock screens</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fira+Sans:wght@400;500;700&display=swap"><style>{CSS}</style></head><body><main>
<h1>Team Tracker mock screens</h1><p class="lead">Pictures of what we will build, with made-up riders and a drawn sample map. The real site will use a street map.</p>
<h2>Dashboard</h2><p>Public at /demo. This is one rider's full day, from Start duty in the morning to End duty in the evening. Stop numbers match on the map and in the list. Only the rider you click has a path. Other riders stay as markers.</p>
<div class="scroll"><div class="win dashwin"><div class="url">/demo</div><div class="dash"><aside><p class="brand">Karachi Riders<small>Team Tracker</small></p><ul>
{rider('Falcon','off','Duty ended at 17:45',True)}{rider('Markhor','on','Updated 20 seconds ago')}{rider('Chinar','no','Last seen 17:21, 31 min ago')}{rider('Ravi','off','Last duty ended yesterday')}</ul></aside>
<div>{MAP}</div><aside><div class="head"><b>Falcon</b>{status('off')}</div><div class="date"><span>Today, 20 Dec 2026</span><span>Change</span></div>{TOTALS}{TIMELINE}</aside></div></div></div>
<h2>Rider app</h2><p>The rider enters the codes once. After that, the team name and code stay at the top and there is one small button.</p><div class="phones">
{phone(JOIN,'Join','Shown once, after installing.')}{phone(OFF,'Off duty','Nothing is recorded.')}{phone(ON,'On duty','Recording, even with the screen locked.')}{phone(OFFLINE,'No internet','Work continues. Nothing is lost.')}{phone(ENDED,'End of the day','Recording has stopped.')}{phone(NOTIF,'Phone locked','Android requires this notice while tracking.')}
{phone(f'<div class="mini"><div class="m">{MAP_SMALL}</div><div class="b"><div class="head"><b>Falcon</b>{status("off")}</div>{TOTALS}{TIMELINE}</div></div>','Dashboard on a phone','The website, for an owner who is out.')}</div>
<h2>Manage riders</h2><p>At /admin, behind the admin password. Adding a rider gives you a message to paste into WhatsApp.</p>
<div class="two"><div class="win"><div class="url">/admin</div><div class="pad"><h3>Karachi Riders</h3><p>Team code: <b>K7MPQ4</b></p><div class="add"><span class="in">Falcon</span><span class="btn">Add rider</span></div>
{''.join(f'<div class="row"><b>{n}</b>{status(k)}<span class="btn alt">New code</span><span class="btn del">Remove</span></div>' for n,k in [('Markhor','on'),('Chinar','no'),('Ravi','off')])}<p class="fine">Use <b>New code</b> when a rider changes phone or loses the code. The old phone stops working when the new one joins.</p></div></div>
<div class="win done"><div class="pad"><h3>Falcon added</h3><p>Send this message to the rider. The rider code is shown only once.</p><div class="msg">Install Team Tracker: [link to /get-app]
Team code: K7MPQ4
Rider code: 482 913</div><span class="btn">Copy message</span></div></div></div>
<h2>Get the app</h2><p>At /get-app. This is the link in the WhatsApp message.</p>
<div class="win"><div class="url">/get-app</div><div class="pad two"><div><h3>Install Team Tracker</h3><ol class="steps"><li>Tap <b>Download for Android</b>.</li><li>Open the file. If Android asks, allow installs from this source.</li><li>Open the app and enter your two codes.</li><li>Allow location when asked, then tap <b>Start duty</b>.</li></ol></div><div><span class="btn big">Download for Android</span><p style="margin-top:10px"><small>Android 7 or newer. Not available for iPhone.</small></p></div></div></div>
<h2>Workflows</h2><p>The four things people do, and who does each step.</p><div class="flows">{FLOWS}</div></main></body></html>'''
Path(__file__).with_name('index.html').write_text(HTML, encoding='utf-8', newline='\n')
