# Assets: images, screenshots, icons

## Decide per scene

- **The product's real UI** (screenshots from the brand's site or app) beats any
  generated mockup: it is the truth, and people recognise it. BYG SMART reuses
  its own app screenshots (`own-*.webp`) and the app on a tablet.
- **Generated photos** for what nobody has photographed yet: the finished
  building at blue hour, an interior, trades at work, a person speaking to a phone.
- **DOM + SVG** for anything that changes on scroll (cards, charts, plans, chat).
- **Procedural 3D** for the spine object.

## Generating with Higgsfield (MCP)

1. `balance` and `get_preferences`, then `estimate_image_cost` for each size and
   quality you plan. With `model: "auto"` the server picks `gpt_image_2_6`.
   Quotes seen so far: 1.75 to 3.25 credits per image depending on resolution
   and quality (4k high is the top of that range). Always quote first; tell the
   person the total.
2. Write every prompt with the **style lock** below, then send all of a round in
   one `generate_image_batch`, wait with `jobs_wait` (timeout 15 s, repeat), and
   look at every result before using it.
3. Consistent series (time-lapse, before/after, same place at another hour):
   generate the anchor frame first, then pass it as `medias: [{ value: <job_id>,
   role: "image_references" }]` with "Edit this exact photo. Keep the identical
   camera position, framing, lens …" and describe only what changes.
4. Download the result URL, convert to WebP, check the size.

Budget for a full homepage: 10 to 20 images, about 20 to 60 credits.
BYG SMART used one batch of 10 (villa at blue hour and in daylight, interior,
six trades portraits, a voice-assistant shot).

### Style lock (paste into every prompt of a site)

```
<Subject and action, concrete: materials, colours, count of things>.
<Light and time: e.g. blue hour, deep clear blue sky, warm interior light>.
Camera: <angle>, <height>, <lens mm>, corrected verticals, <where the subject sits
in the frame and how much empty space there is for text>.
Photorealistic, high dynamic range, magazine-quality <architectural/editorial> photography.
No people / <or: people described generically, no recognisable faces>, no text, no logos, no watermark.
```

Composition matters more than detail: say where the subject sits ("centred,
occupying the middle 60 percent of the frame width, generous calm sky above")
so headlines have room and photo-matched 3D has a predictable framing.
Ask for the exact geometry the 3D model will have ("exactly two adjoining gabled
volumes … a taller two-storey gable on the left"), so the fit is possible.

### Rules

- Never generate a real person, a real brand's logo, or a real address as if
  it were real. Use the person's own brand assets for their own site.
- Do not let text appear in generated images ("no text, no signage"); put text
  in the DOM.
- Keep the people generic and diverse; no faces as the focus unless asked.

## Converting and sizing

```bash
python3 - <<'EOF'
from PIL import Image
im = Image.open('in.png').convert('RGB')
im.thumbnail((2560, 2560))           # full-bleed hero: 2560 wide; cards: 900 to 1600
im.save('assets/img/villa.webp', 'WEBP', quality=82, method=6)
EOF
```

| Use | Width | Target size |
|---|---|---|
| full-bleed hero / finale | 2560 | under 700 kB |
| secondary full-bleed | 1600 to 2560 | under 400 kB |
| cards, portraits (3:4) | 900 | under 100 kB |
| UI screenshots | 1200 to 1600 | under 130 kB |

- Give every `<img>` its real `width` and `height` attributes (no layout shift)
  and keep `height: auto` in CSS (the engine reset does this; without it the
  attribute stretches the image).
- A screenshot that has its own device bezel: do not add a CSS frame around it.
  Make the corners outside the device transparent (flood fill from the corners
  to RGBA) and use `filter: drop-shadow()` instead of `box-shadow`.
- Logos as inline SVG or small `.svg` files, in a light and a dark variant.
- Fonts: system stack or one variable font; preload it and pass it to
  `loader.load({ fonts: [...] })` so text does not reflow after the loader.
- Before publishing, check that every file in `assets/` is referenced
  (`grep -o 'assets/img/[^"\x27) ]*' -rh index.html css js | sort -u`).
