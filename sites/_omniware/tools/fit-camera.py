#!/usr/bin/env python3
"""OMNIWARE camera fit: find the orbit pose that makes a 3D model line up with a photo.

Use it when a scene should dissolve from a procedural 3D render into a real
photo (or a generated image) of the same object. Pick 8-12 clear corners in the
photo, write down the matching model coordinates, and let a least-squares
search (Nelder-Mead with random restarts, no dependencies) find the camera.

    python3 sites/_omniware/tools/fit-camera.py pairs.json

pairs.json:
{
  "view":   [1440, 900],             # viewport the photo covers (CSS px)
  "photo":  [1280, 720],             # size of the copy you measured points on
  "cover":  true,                    # the <img> uses object-fit: cover
  "objectPosition": [0.5, 0.5],      # CSS object-position as fractions
  "camHeight": [1.2, 2.6],           # optional: keep the eye at this world height
  "fov": [16, 45], "radius": [5, 120],
  "pairs": [
    [[-3.75, 10.3, 0.1], [345, 68]], # [model x,y,z], [photo px, py]
    ...
  ]
}

Prints az/el/r/target/fov as an orbit pose (same convention as
omniware/three/camera.js orbit(): azimuth 0 = +z, elevation up) plus the
residual of every point. An RMS under ~12 px on a 1440 px view reads as a match.
`cover` is the photo's aspect and `coverX` its object-position: at run time the
site keeps the render glued to the photo on any screen (see
skills/omniware/references/three-recipes.md, "Photo-matched camera").
Fit with objectPosition 0.5, then crop in CSS and let the site shift the view.
"""
import json, math, random, sys

if len(sys.argv) < 2:
    print(__doc__)
    sys.exit(1)
cfg = json.load(open(sys.argv[1]))
W, H = cfg.get('view', [1440, 900])
pw, ph = cfg.get('photo', [W, H])
ox, oy = cfg.get('objectPosition', [0.5, 0.5])
if cfg.get('cover', True):
    s = max(W / pw, H / ph)
else:
    s = min(W / pw, H / ph)
dx, dy = (W - pw * s) * ox, (H - ph * s) * oy
pairs = [(tuple(m), (p[0] * s + dx, p[1] * s + dy)) for m, p in cfg['pairs']]
fov_lo, fov_hi = cfg.get('fov', [16, 45])
r_lo, r_hi = cfg.get('radius', [5, 120])
cam_h = cfg.get('camHeight')


def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    l = math.sqrt(dot(a, a))
    return (a[0] / l, a[1] / l, a[2] / l)


def camera(prm):
    tx, ty, tz, az, el, r, _ = prm
    a, e = math.radians(az), math.radians(el)
    return (tx + r * math.cos(e) * math.sin(a), ty + r * math.sin(e), tz + r * math.cos(e) * math.cos(a))


def proj(p, prm):
    tx, ty, tz, az, el, r, fov = prm
    cam = camera(prm)
    f = norm(sub((tx, ty, tz), cam)); sv = norm(cross(f, (0, 1, 0))); u = cross(sv, f)
    d = sub(p, cam); x, y, z = dot(d, sv), dot(d, u), dot(d, f)
    if z <= 0.01: return (1e6, 1e6)
    k = 1 / math.tan(math.radians(fov) / 2)
    return (((k / (W / H)) * x / z * 0.5 + 0.5) * W, (-(k * y / z) * 0.5 + 0.5) * H)


def err(prm):
    if not (fov_lo < prm[6] < fov_hi and r_lo < prm[5] < r_hi): return 1e12
    if cam_h and not (cam_h[0] <= camera(prm)[1] <= cam_h[1]): return 1e12
    return sum((px - qx) ** 2 + (py - qy) ** 2 for (m, (qx, qy)) in pairs for (px, py) in [proj(m, prm)])


def nelder_mead(x0, step, it):
    n = len(x0)
    pts = [x0] + [[x0[j] + (step[j] if j == i else 0) for j in range(n)] for i in range(n)]
    vals = [err(p) for p in pts]
    for _ in range(it):
        o = sorted(range(n + 1), key=lambda i: vals[i]); pts = [pts[i] for i in o]; vals = [vals[i] for i in o]
        c = [sum(p[j] for p in pts[:-1]) / n for j in range(n)]
        xr = [c[j] + (c[j] - pts[-1][j]) for j in range(n)]; fr = err(xr)
        if fr < vals[0]:
            xe = [c[j] + 2 * (c[j] - pts[-1][j]) for j in range(n)]; fe = err(xe)
            pts[-1], vals[-1] = (xe, fe) if fe < fr else (xr, fr)
        elif fr < vals[-2]:
            pts[-1], vals[-1] = xr, fr
        else:
            xc = [c[j] + 0.5 * (pts[-1][j] - c[j]) for j in range(n)]; fc = err(xc)
            if fc < vals[-1]:
                pts[-1], vals[-1] = xc, fc
            else:
                pts = [pts[0]] + [[pts[0][j] + 0.5 * (p[j] - pts[0][j]) for j in range(n)] for p in pts[1:]]
                vals = [err(p) for p in pts]
    i = min(range(n + 1), key=lambda i: vals[i])
    return pts[i], vals[i]


# start the search around the model's centre
cx = sum(m[0] for m, _ in pairs) / len(pairs)
cy = sum(m[1] for m, _ in pairs) / len(pairs)
cz = sum(m[2] for m, _ in pairs) / len(pairs)
random.seed(3)
best = None
for _ in range(40):
    x0 = [cx + random.uniform(-3, 3), cy + random.uniform(-3, 3), cz + random.uniform(-3, 3),
          random.uniform(-60, 60), random.uniform(-8, 30), random.uniform(r_lo + 5, min(r_hi, 80)),
          random.uniform(fov_lo + 1, fov_hi - 1)]
    x, v = nelder_mead(x0, [1, 1, 1, 5, 3, 8, 5], 3000)
    if best is None or v < best[1]: best = (x, v)
x, v = best
tx, ty, tz, az, el, r, fov = x
print(f"pose: {{ az: {az:.2f}, el: {el:.2f}, r: {r:.2f}, t: [{tx:.3f}, {ty:.3f}, {tz:.3f}], fov: {fov:.2f}, "
      f"cover: {pw}/{ph}, coverX: {ox} }}")
print(f"camera at y = {camera(x)[1]:.2f}   rms = {math.sqrt(v / len(pairs)):.1f} px")
for m, q in pairs:
    p = proj(m, x)
    print(f"  {m} -> ({p[0]:.0f}, {p[1]:.0f})  want ({q[0]:.0f}, {q[1]:.0f})  off {math.hypot(p[0]-q[0], p[1]-q[1]):.0f} px")
