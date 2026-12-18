# Draws a hand-wobbled pill outline (fill and stroke versions) in the style of edge.svg / frame.svg.
import math, random, sys
out = sys.argv[1]
def pill(W, H, amp, seed, step=4.0):
    rnd = random.Random(seed)
    m = 2.0                      # margin so the wobble and stroke stay inside the viewBox
    r = H/2 - m
    L = W - 2*m - 2*r            # straight length
    per = 2*L + 2*math.pi*r
    waves = [(rnd.uniform(.5, 1), rnd.randint(2, 4), rnd.uniform(0, 6.3)),
             (rnd.uniform(.25, .5), rnd.randint(6, 11), rnd.uniform(0, 6.3))]
    pts = []
    n = int(per/step)
    j = 0
    for i in range(n):
        s = per*i/n
        if s < L:                       # top edge, left to right
            x, y, nx, ny = m+r+s, m, 0, -1
        elif s < L+math.pi*r:           # right cap
            a = -math.pi/2 + (s-L)/r
            x, y, nx, ny = m+r+L+r*math.cos(a), H/2+r*math.sin(a), math.cos(a), math.sin(a)
        elif s < 2*L+math.pi*r:         # bottom edge, right to left
            x, y, nx, ny = m+r+L-(s-L-math.pi*r), H-m, 0, 1
        else:                           # left cap
            a = math.pi/2 + (s-2*L-math.pi*r)/r
            x, y, nx, ny = m+r+r*math.cos(a), H/2+r*math.sin(a), math.cos(a), math.sin(a)
        t = s/per
        j = j*.6 + rnd.uniform(-1, 1)*.4
        d = amp*(sum(a*math.sin(2*math.pi*k*t+p) for a, k, p in waves)/1.25 + .3*j)
        pts.append((x+nx*d, y+ny*d))
    return "M" + " L".join(f"{x:.2f},{y:.2f}" for x, y in pts) + " Z"
def svg(W, H, d, stroke):
    paint = 'fill="none" stroke="#000" stroke-width="1.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"' if stroke else 'fill="#000"'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none"><path d="{d}" {paint}/></svg>'
for name, W, H, amp, seed in [("pill", 600, 56, 2.4, 7), ("pill-sm", 120, 46, 1.4, 3)]:
    d = pill(W, H, amp, seed)
    open(f"{out}/{name}.svg", "w").write(svg(W, H, d, False))
    open(f"{out}/{name}-line.svg", "w").write(svg(W, H, d, True))
