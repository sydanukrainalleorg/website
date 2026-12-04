#!/usr/bin/env python3
"""Draws the eight Christmas card designs (one per price) and saves them to public/img/cards/.

Each card: <key>-1200.webp (site, online card), <key>-640.webp (site grid), <key>-600.jpg (email).
The artwork has no text, so one set serves EN/FI/UK.
Needs: pip install playwright pillow (Chrome at /usr/bin/google-chrome).
Run: python3 tools/build_cards.py
"""
import io, math, random, base64
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent / "public"
OUT = ROOT / "img" / "cards"
W, H = 1200, 800


def flakes(n, seed, color="#fff", rmin=1.5, rmax=4.5, op=(0.35, 0.95)):
    r = random.Random(seed)
    return "".join(f'<circle cx="{r.uniform(0, W):.0f}" cy="{r.uniform(0, H):.0f}" r="{r.uniform(rmin, rmax):.1f}" '
                   f'fill="{color}" opacity="{r.uniform(*op):.2f}"/>' for _ in range(n))


def stars(n, seed, ymax=H * 0.6):
    r = random.Random(seed)
    out = ""
    for _ in range(n):
        x, y, s = r.uniform(0, W), r.uniform(0, ymax), r.uniform(0.8, 2.6)
        out += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{s:.1f}" fill="#FFF6D8" opacity="{r.uniform(.4, 1):.2f}"/>'
    return out


def snowflake(cx, cy, R, stroke="#fff", sw=6, op=1):
    arms = ""
    for k in range(6):
        a = k * 60
        arm = (f'<line x1="0" y1="0" x2="0" y2="{-R}"/>'
               f'<path d="M0 {-R*.35} l{R*.16} {-R*.16} M0 {-R*.35} l{-R*.16} {-R*.16}"/>'
               f'<path d="M0 {-R*.6} l{R*.22} {-R*.2} M0 {-R*.6} l{-R*.22} {-R*.2}"/>'
               f'<path d="M0 {-R*.82} l{R*.12} {-R*.1} M0 {-R*.82} l{-R*.12} {-R*.1}"/>'
               f'<circle cx="0" cy="{-R}" r="{sw*.9}" fill="{stroke}" stroke="none"/>')
        arms += f'<g transform="rotate({a})">{arm}</g>'
    return (f'<g transform="translate({cx} {cy})" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" fill="none" opacity="{op}">'
            f'{arms}<polygon points="{" ".join(f"{R*.14*math.sin(math.radians(i*60)):.1f},{-R*.14*math.cos(math.radians(i*60)):.1f}" for i in range(6))}"/></g>')


def hills(color, y0, amp, seed, op=1):
    r = random.Random(seed)
    pts = [(0, y0)]
    x = 0
    while x < W:
        x += r.uniform(160, 300)
        pts.append((x, y0 + r.uniform(-amp, amp)))
    d = f"M0 {H} L0 {y0} " + " ".join(f"Q{(pts[i][0]+pts[i+1][0])/2:.0f} {pts[i][1]-amp*.6:.0f} {pts[i+1][0]:.0f} {pts[i+1][1]:.0f}" for i in range(len(pts) - 1)) + f" L{W} {H}Z"
    return f'<path d="{d}" fill="{color}" opacity="{op}"/>'


def fir(x, base, h, color="#173A26", snow=True):
    w = h * .42
    tiers = ""
    for i in range(4):
        top = base - h + i * h * .2
        bw = w * (.45 + i * .18)
        tiers += f'<path d="M{x} {top} L{x+bw} {top + h*.34} L{x-bw} {top + h*.34}Z" fill="{color}"/>'
        if snow:
            tiers += f'<path d="M{x} {top} L{x+bw*.35} {top + h*.12} Q{x} {top+h*.08} {x-bw*.35} {top + h*.12}Z" fill="#fff" opacity=".85"/>'
    return tiers + f'<rect x="{x-h*.04}" y="{base-h*.06}" width="{h*.08}" height="{h*.1}" fill="#4A3423"/>'


def border(color="#D4A23A", inner="#F4F0E3", op=.9):
    return (f'<rect x="22" y="22" width="{W-44}" height="{H-44}" rx="18" fill="none" stroke="{color}" stroke-width="4" opacity="{op}"/>'
            f'<rect x="34" y="34" width="{W-68}" height="{H-68}" rx="12" fill="none" stroke="{inner}" stroke-width="1.5" opacity=".45"/>')


def logo(x, y, s=1, color="#F4F0E3", dot="#C1471D", op=.8):
    rings = "".join(f'<circle r="{r*s}" fill="none" stroke="{color}" stroke-width="{2*s}"/>' for r in (8, 15, 22))
    return f'<g transform="translate({x} {y})" opacity="{op}">{rings}<circle r="{3.5*s}" fill="{dot}"/></g>'


def defs_glow(id_, c1, c2="rgba(0,0,0,0)"):
    return f'<radialGradient id="{id_}"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></radialGradient>'


# ---------- 1. Snowflake (5 €) ----------
def c_snow():
    return f'''<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFE3F2"/><stop offset="1" stop-color="#8FB4D3"/></linearGradient>
{defs_glow("g", "rgba(255,255,255,.9)")}</defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>
<circle cx="600" cy="390" r="330" fill="url(#g)" opacity=".7"/>
{snowflake(600, 390, 250, "#fff", 11)}
{snowflake(600, 390, 250, "#5E8DB8", 3, .6)}
{snowflake(180, 170, 70, "#fff", 4, .8)}{snowflake(1030, 610, 90, "#fff", 5, .8)}{snowflake(1040, 150, 45, "#fff", 3, .7)}{snowflake(150, 630, 50, "#fff", 3, .7)}
{flakes(140, 1)}
{border("#fff", "#fff", .8)}{logo(1120, 720, 1, "#fff", "#C1471D", .85)}'''


# ---------- 2. Candle (10 €) ----------
def c_candle():
    sprig = ""
    r = random.Random(4)
    for side in (-1, 1):
        for i in range(9):
            ang = side * (20 + i * 8)
            L = 220 - i * 12
            sprig += f'<line x1="{600 + side*40}" y1="620" x2="{600 + side*40 + side*L*math.cos(math.radians(abs(ang)-10)):.0f}" y2="{620 - L*math.sin(math.radians(abs(ang)-10))*.35 + r.uniform(-10,30):.0f}" stroke="#2F5D3A" stroke-width="{r.uniform(10,16):.0f}" stroke-linecap="round"/>'
    berries = "".join(f'<circle cx="{x}" cy="{y}" r="13" fill="#B3261E"/><circle cx="{x-4}" cy="{y-4}" r="4" fill="#fff" opacity=".5"/>' for x, y in ((520, 640), (545, 655), (680, 642), (655, 660), (700, 630)))
    return f'''<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B1F33"/><stop offset="1" stop-color="#3A2A2A"/></linearGradient>
{defs_glow("halo", "rgba(255,196,92,.75)")}{defs_glow("fl", "#FFF7D6", "rgba(255,166,0,.9)")}
<linearGradient id="wax" x1="0" x2="1"><stop offset="0" stop-color="#8E1C16"/><stop offset=".45" stop-color="#C8372C"/><stop offset="1" stop-color="#7A1712"/></linearGradient></defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>
<circle cx="600" cy="250" r="360" fill="url(#halo)"/>
<path d="M0 0H1200V800H0Z M260 90 H940 V560 H260Z" fill="#000" opacity=".18" fill-rule="evenodd"/>
<path d="M600 90V560 M260 320H940" stroke="#000" stroke-opacity=".25" stroke-width="14"/>
{flakes(60, 7, "#fff", 1.5, 3.5, (.3, .7)).replace('cy="', 'cy="').replace("<circle", "<circle")}
<rect x="540" y="290" width="120" height="340" rx="10" fill="url(#wax)"/>
<path d="M540 300 q20 26 34 4 q12 40 30 6 q16 22 30 -4 q12 18 26 -6 V290 H540Z" fill="#E04B3F"/>
<line x1="600" y1="290" x2="600" y2="262" stroke="#2A1A12" stroke-width="5"/>
<path d="M600 140 C640 200 632 250 600 268 C568 250 560 200 600 140Z" fill="url(#fl)"/>
<path d="M600 200 C614 228 612 250 600 258 C588 250 586 228 600 200Z" fill="#fff" opacity=".9"/>
{sprig}{berries}
{border()}{logo(1120, 720)}'''


# ---------- 3. Star (25 €) ----------
def c_star():
    rays = "".join(f'<line x1="600" y1="250" x2="{600 + 900*math.cos(math.radians(a)):.0f}" y2="{250 + 900*math.sin(math.radians(a)):.0f}" stroke="#FFE7A3" stroke-width="{3 if a % 45 else 6}" opacity="{.12 if a % 45 else .28}"/>' for a in range(0, 360, 15))
    pts = []
    for i in range(16):
        R = 120 if i % 4 == 0 else (60 if i % 2 == 0 else 30)
        a = math.radians(i * 22.5 - 90)
        pts.append(f"{600 + R*math.cos(a):.1f},{250 + R*math.sin(a):.1f}")
    return f'''<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B1838"/><stop offset=".7" stop-color="#22305A"/><stop offset="1" stop-color="#3B4A78"/></linearGradient>
{defs_glow("halo", "rgba(255,226,140,.8)")}<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1BF"/><stop offset=".5" stop-color="#F2C14E"/><stop offset="1" stop-color="#C98A1B"/></linearGradient></defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>{stars(180, 3)}{rays}
<circle cx="600" cy="250" r="260" fill="url(#halo)"/>
<polygon points="{" ".join(pts)}" fill="url(#gold)" stroke="#FFF6D8" stroke-width="2"/>
<circle cx="600" cy="250" r="16" fill="#fff"/>
{hills("#DCE6F2", 610, 30, 2)}{hills("#F4F7FB", 680, 25, 5)}
{fir(180, 650, 160, "#14305A")}{fir(260, 680, 110, "#14305A")}{fir(1010, 660, 170, "#14305A")}{fir(1090, 690, 100, "#14305A")}
{flakes(40, 9, "#fff", 1, 2.5, (.3, .8))}{border()}{logo(1120, 60, 1, "#F4F0E3", "#C1471D", .7)}'''


# ---------- 4. Fir tree (50 €) ----------
def c_tree():
    r = random.Random(11)
    baub = ""
    for _ in range(26):
        y = r.uniform(230, 600)
        half = (y - 160) * .52
        x = 600 + r.uniform(-half * .8, half * .8)
        c = r.choice(["#B3261E", "#D4A23A", "#F4F0E3", "#C1471D", "#B3261E"])
        baub += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r.uniform(9,15):.0f}" fill="{c}"/><circle cx="{x-4:.0f}" cy="{y-4:.0f}" r="3.5" fill="#fff" opacity=".6"/>'
    garland = "".join(f'<path d="M{600-(y-160)*.5} {y} Q600 {y+40} {600+(y-160)*.5} {y+22}" fill="none" stroke="#F2C14E" stroke-width="4" opacity=".85"/>' for y in (270, 380, 490))
    tree = ""
    for i, (top, bw) in enumerate(((150, 120), (230, 175), (320, 230), (420, 280))):
        tree += f'<path d="M600 {top} L{600+bw} {top+200} Q600 {top+230} {600-bw} {top+200}Z" fill="{["#2E6B3F", "#27603A", "#215534", "#1B4A2D"][i]}"/>'
    star = " ".join(f"{600 + (44 if i % 2 == 0 else 18)*math.cos(math.radians(i*36-90)):.1f},{140 + (44 if i % 2 == 0 else 18)*math.sin(math.radians(i*36-90)):.1f}" for i in range(10))
    gifts = ('<rect x="430" y="640" width="90" height="70" fill="#B3261E"/><rect x="468" y="640" width="14" height="70" fill="#F2C14E"/>'
             '<rect x="690" y="650" width="80" height="60" fill="#D4A23A"/><rect x="723" y="650" width="14" height="60" fill="#B3261E"/>'
             '<rect x="545" y="660" width="60" height="50" fill="#F4F0E3"/><rect x="569" y="660" width="12" height="50" fill="#2E6B3F"/>')
    return f'''<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7A1A16"/><stop offset="1" stop-color="#3E0D0B"/></linearGradient>{defs_glow("halo", "rgba(255,210,120,.45)")}</defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>
<circle cx="600" cy="400" r="420" fill="url(#halo)"/>
<rect x="0" y="700" width="{W}" height="100" fill="#F4F0E3"/>
<rect x="580" y="610" width="40" height="70" fill="#5A3B22"/>
{tree}{garland}{baub}<polygon points="{star}" fill="#F2C14E" stroke="#FFF1BF" stroke-width="3"/>{gifts}
{flakes(90, 12, "#fff", 1.5, 4, (.3, .8))}{border()}{logo(1120, 60)}'''


# ---------- 5. Bells (100 €) ----------
def bell(x, y, s, rot):
    return (f'<g transform="translate({x} {y}) rotate({rot}) scale({s})">'
            '<path d="M0 -120 C-60 -120 -80 -60 -82 0 C-84 40 -110 60 -120 80 H120 C110 60 84 40 82 0 C80 -60 60 -120 0 -120Z" fill="url(#gold)" stroke="#8A5A10" stroke-width="3"/>'
            '<path d="M-118 80 H118 Q120 96 104 98 H-104 Q-120 96 -118 80Z" fill="#C98A1B"/>'
            '<circle cx="0" cy="112" r="22" fill="#C98A1B"/><path d="M-40 -90 C-70 -40 -66 20 -84 62" stroke="#FFF6D8" stroke-width="10" fill="none" opacity=".5" stroke-linecap="round"/></g>')


def c_bells():
    notes = ""
    r = random.Random(21)
    for _ in range(14):
        x, y, s = r.uniform(120, 1080), r.uniform(90, 700), r.uniform(.6, 1.3)
        if 380 < x < 820 and 160 < y < 640:
            continue
        notes += (f'<g transform="translate({x:.0f} {y:.0f}) scale({s:.2f}) rotate({r.uniform(-20,20):.0f})" fill="#F4E3B0" opacity=".75">'
                  '<ellipse cx="0" cy="0" rx="14" ry="10" transform="rotate(-20)"/><rect x="11" y="-58" width="4" height="58"/>'
                  '<path d="M15 -58 q20 10 22 32 q-6 -14 -22 -16Z"/></g>')
    holly = ('<g transform="translate(600 200)">'
             '<path d="M0 0 C-30 -40 -90 -40 -130 -20 C-100 -10 -110 10 -80 14 C-60 30 -30 20 0 0Z" fill="#2E6B3F"/>'
             '<path d="M0 0 C30 -40 90 -40 130 -20 C100 -10 110 10 80 14 C60 30 30 20 0 0Z" fill="#27603A"/>'
             '<circle cx="-14" cy="-8" r="15" fill="#B3261E"/><circle cx="14" cy="-8" r="15" fill="#C8372C"/><circle cx="0" cy="12" r="15" fill="#B3261E"/></g>')
    ribbon = '<path d="M600 200 C520 260 470 300 470 330 M600 200 C680 260 730 300 730 330" stroke="#B3261E" stroke-width="16" fill="none"/>'
    return f'''<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1F3526"/><stop offset="1" stop-color="#0F2016"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1BF"/><stop offset=".5" stop-color="#F2C14E"/><stop offset="1" stop-color="#B9800F"/></linearGradient>{defs_glow("halo", "rgba(242,193,78,.35)")}</defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/><circle cx="600" cy="420" r="420" fill="url(#halo)"/>
<g stroke="#F4E3B0" stroke-opacity=".18" stroke-width="2">{"".join(f'<line x1="60" y1="{y}" x2="1140" y2="{y}"/>' for y in (660, 676, 692, 708, 724))}</g>
{notes}{ribbon}{bell(480, 440, 1.05, 12)}{bell(720, 440, 1.05, -12)}{holly}
{flakes(50, 22, "#fff", 1, 3, (.25, .7))}{border()}{logo(1120, 60)}'''


# ---------- 6. Northern lights (250 €) ----------
def c_aurora():
    bands = ""
    r = random.Random(31)
    for i, (c, y, op) in enumerate((("#3DF5A2", 260, .55), ("#2BD6C0", 210, .45), ("#9B6BFF", 160, .35), ("#62FFB1", 320, .4))):
        d = f"M-50 {y} " + " ".join(f"Q{x+150} {y + r.uniform(-120, 80):.0f} {x+300} {y + r.uniform(-60, 60):.0f}" for x in range(-50, 1250, 300)) + f" L1300 {y+170} L-50 {y+170}Z"
        bands += f'<path d="{d}" fill="url(#ab{i})" opacity="{op}" filter="url(#blur)"/>'
        bands = f'<linearGradient id="ab{i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c}" stop-opacity="0"/><stop offset=".35" stop-color="{c}"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></linearGradient>' + bands
    forest = "".join(fir(x, 720 + r.uniform(-10, 10), r.uniform(90, 180), "#06120E", False) for x in range(30, 1220, 55))
    cabin = ('<g transform="translate(820 610)"><rect x="0" y="0" width="120" height="80" fill="#0B1A14"/><path d="M-14 4 L60 -50 L134 4Z" fill="#0B1A14"/>'
             '<path d="M-14 4 L60 -50 L134 4" fill="none" stroke="#fff" stroke-width="8" opacity=".85"/>'
             '<rect x="22" y="22" width="28" height="24" fill="#FFC861"/><rect x="72" y="22" width="28" height="24" fill="#FFC861"/></g>')
    dog = ('<g transform="translate(340 738) scale(1.1)" fill="#06120E"><ellipse cx="0" cy="0" rx="40" ry="16"/><rect x="-34" y="4" width="8" height="34"/><rect x="-18" y="6" width="8" height="32"/>'
           '<rect x="20" y="6" width="8" height="32"/><rect x="30" y="4" width="8" height="34"/><path d="M34 -8 L58 -34 L70 -30 L74 -46 L80 -30 L84 -20 L66 -6Z"/>'
           '<path d="M-38 -6 Q-62 -20 -66 -2" stroke="#06120E" stroke-width="7" fill="none"/></g>'
           '<g transform="translate(262 724) scale(1.1)" fill="#06120E"><circle cx="0" cy="-40" r="12"/><rect x="-12" y="-28" width="24" height="44" rx="8"/><rect x="-11" y="14" width="9" height="40"/><rect x="2" y="14" width="9" height="40"/>'
           '<path d="M10 -16 L64 18" stroke="#06120E" stroke-width="4"/></g>')
    return f'''<defs><filter id="blur"><feGaussianBlur stdDeviation="22"/></filter><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#030A1A"/><stop offset=".7" stop-color="#0B2A3A"/><stop offset="1" stop-color="#123A3A"/></linearGradient></defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>{stars(220, 33, 520)}{bands}
{hills("#DDEBF0", 700, 18, 34)}{forest}{cabin}<rect x="0" y="740" width="{W}" height="60" fill="#E9F2F5"/>
{flakes(40, 35, "#fff", 1, 2.5, (.3, .8))}{border("#9FF5D0", "#fff", .7)}{logo(1120, 60, 1, "#E9F2F5")}'''


# ---------- 7. Golden (500 €) ----------
def c_golden():
    r = random.Random(41)
    dots = "".join(f'<circle cx="{r.uniform(60,1140):.0f}" cy="{r.uniform(60,740):.0f}" r="{r.uniform(1,3.5):.1f}" fill="#F2C14E" opacity="{r.uniform(.2,.8):.2f}"/>' for _ in range(160))
    ornament = "".join(f'<path d="M{600 + 300*math.cos(math.radians(a)):.0f} {400 + 300*math.sin(math.radians(a)):.0f} q {12*math.cos(math.radians(a+90)):.0f} {12*math.sin(math.radians(a+90)):.0f} 0 {0}" />' for a in range(0, 360, 30))
    rings = "".join(f'<circle cx="600" cy="420" r="{rr}" fill="none" stroke="#2E1F05" stroke-opacity=".55" stroke-width="7"/>' for rr in (60, 110, 160))
    laurel = ""
    for side in (-1, 1):
        for i in range(10):
            a = math.radians(110 + i * 14) if side == -1 else math.radians(70 - i * 14)
            x, y = 600 + 300 * math.cos(a), 420 + 300 * math.sin(a)
            laurel += f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="26" ry="10" fill="#E2B04A" transform="rotate({math.degrees(a) + 90*side:.0f} {x:.0f} {y:.0f})" opacity=".9"/>'
    return f'''<defs><radialGradient id="bg" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#244A33"/><stop offset="1" stop-color="#0A1710"/></radialGradient>
<radialGradient id="ball" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFF6D2"/><stop offset=".35" stop-color="#F2C14E"/><stop offset=".8" stop-color="#B9800F"/><stop offset="1" stop-color="#6E4A06"/></radialGradient></defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>{dots}
<line x1="600" y1="0" x2="600" y2="200" stroke="#F2C14E" stroke-width="4"/>
<path d="M600 200 C560 160 520 180 540 205 C556 222 590 210 600 200 C610 210 644 222 660 205 C680 180 640 160 600 200Z" fill="#B3261E"/>
<rect x="570" y="198" width="60" height="34" rx="6" fill="#D4A23A" stroke="#8A5A10" stroke-width="3"/>
<circle cx="600" cy="420" r="200" fill="url(#ball)"/>{rings}<circle cx="600" cy="420" r="20" fill="#C1471D"/>
<path d="M470 330 Q520 280 580 270" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round" opacity=".5"/>
{laurel}
<rect x="22" y="22" width="{W-44}" height="{H-44}" rx="18" fill="none" stroke="#F2C14E" stroke-width="8"/>
<rect x="40" y="40" width="{W-80}" height="{H-80}" rx="10" fill="none" stroke="#F2C14E" stroke-width="2" opacity=".7"/>
{"".join(f'<circle cx="{x}" cy="{y}" r="10" fill="#F2C14E"/>' for x, y in ((40, 40), (1160, 40), (40, 760), (1160, 760)))}'''


# ---------- 8. Puppy (2 500 €) ----------
def c_puppy():
    photo = base64.b64encode((ROOT / "img/christmas-malinois-puppy-1200.webp").read_bytes()).decode()
    lights = ""
    r = random.Random(51)
    for i in range(24):
        x = 40 + i * 48
        y = 36 + 18 * math.sin(i * .9)
        c = ["#B3261E", "#F2C14E", "#3DBE6B", "#F4F0E3"][i % 4]
        lights += f'<circle cx="{x}" cy="{y+14:.0f}" r="9" fill="{c}"/><circle cx="{x}" cy="{y+14:.0f}" r="18" fill="{c}" opacity=".25"/>'
    return f'''<image href="data:image/webp;base64,{photo}" x="0" y="0" width="{W}" height="{H}" preserveAspectRatio="xMidYMid slice"/>
<rect width="{W}" height="{H}" fill="none" stroke="#B3261E" stroke-width="44"/>
<rect x="22" y="22" width="{W-44}" height="{H-44}" fill="none" stroke="#F2C14E" stroke-width="5"/>
<path d="M0 30 Q300 70 600 30 T1200 30" fill="none" stroke="#1F3526" stroke-width="16"/>{lights}
{logo(1120, 730, 1.1, "#fff", "#C1471D", .9)}'''


CARDS = {"x_day": c_snow, "x_treats": c_candle, "x_toys": c_star, "x_month": c_tree,
         "x_vacc": c_bells, "x_train": c_aurora, "x_vest": c_golden, "x_puppy": c_puppy}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = b.new_page(viewport={"width": W, "height": H})
        for key, fn in CARDS.items():
            svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{fn()}</svg>'
            pg.set_content(f'<html><body style="margin:0">{svg}</body></html>')
            im = Image.open(io.BytesIO(pg.screenshot(type="png"))).convert("RGB")
            im.save(OUT / f"{key}-1200.webp", quality=84)
            im.resize((640, 427), Image.LANCZOS).save(OUT / f"{key}-640.webp", quality=82)
            im.resize((600, 400), Image.LANCZOS).save(OUT / f"{key}-600.jpg", quality=85, optimize=True, progressive=True)
            print("card", key)
        b.close()
