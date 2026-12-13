# RLR · imagen de la tarjeta de WhatsApp para la página de Roatán (1200×630)
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from pathlib import Path
R = Path(__file__).resolve().parent.parent / "publico"
im = Image.open(R / "fotos/roatan-1.jpg").convert("RGB")
w, h = im.size; s = max(1200 / w, 630 / h)
im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
x = (im.width - 1200) // 2; y = (im.height - 630) // 2
im = im.crop((x, y, x + 1200, y + 630))
velo = Image.new("L", (1200, 630)); d = ImageDraw.Draw(velo)
for i in range(630): d.line([(0, i), (1200, i)], fill=int(max(0, (i - 180) / 450) * 215))
im = Image.composite(Image.new("RGB", im.size, (3, 25, 31)), im, velo)
d = ImageDraw.Draw(im)
G = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"; A = "/System/Library/Fonts/Avenir Next.ttc"
d.text((64, 380), "NÓMADA · LA DECISIÓN", font=ImageFont.truetype(A, 26, index=5), fill=(191, 238, 230))
d.text((60, 414), "Roatán, Sandy Bay", font=ImageFont.truetype(G, 84), fill=(255, 255, 255))
d.text((64, 530), "4 casas · buceo a 350 m · colegio a 550 m · contactos a un clic", font=ImageFont.truetype(A, 30, index=0), fill=(232, 244, 242))
im.save(R / "og-roatan.jpg", quality=82, optimize=True, progressive=True)
print("og-roatan.jpg", (R / "og-roatan.jpg").stat().st_size)
