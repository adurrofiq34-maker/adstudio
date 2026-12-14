# Uji A/B prompt potret Tokoh dari nol

Tanggal: 14 Desember 2026. Tujuan: membuktikan prompt potret baru (arahan fotografer)
menghasilkan foto yang lebih nyata daripada prompt lama, sebelum dirilis ke pembeli.

## Kenapa prompt lama terlihat AI

- Kulit dipaksa rata: "Do not add marks or spots that are not described", dan SKIN_GUARD
  memuat "even skin tone".
- Latar "pure white" dan "no clipped highlights" bertabrakan dengan "hard key light": model
  memilih cahaya rata (high-key), bayangan keras tidak muncul.
- Kata "photorealistic", kalimat "made-up person, must not resemble any celebrity", dan
  belasan larangan "no ..." mendorong wajah generik yang terlihat seperti hasil render.
- Bahu lurus menghadap kamera, posisi di tengah, dan semua bagian tajam merata membuat
  hasilnya seperti pas foto katalog.

Yang diubah: prompt ditulis sebagai arahan fotografer (kamera, lensa f/4, jarak latar,
bentuk bayangan di bawah hidung dan rahang, kulit setajam bulu mata, kilap alami, anak
rambut, fokus yang sedikit turun di telinga). Latar tetap putih polos, tetap satu cahaya
keras, tetap tanpa frasa cacat palsu (tidak ada jerawat atau bintik yang ditambahkan).

## Cara uji

1. Buka gemini.google.com, pilih mode yang sama untuk kedua prompt (catat: Fast atau Pro).
2. Chat baru untuk setiap generate. Prompt A 5 kali, prompt B 5 kali. Jangan lampirkan foto.
3. Unduh ukuran penuh, lalu beri nilai 1 sampai 5 untuk tiap kolom di bawah.
4. B lolos bila rata-rata "Terlihat foto asli" naik minimal 1 poin dan "Cocok jadi acuan
   identitas" tidak turun.

| No | Prompt | Mode Gemini | Kulit tidak mulus | Bayangan keras terlihat | Rambut menyatu dengan latar | Terlihat foto asli | Cocok jadi acuan identitas |
|---|---|---|---|---|---|---|---|
| 1 | A | | | | | | |
| 2 | A | | | | | | |
| 3 | A | | | | | | |
| 4 | A | | | | | | |
| 5 | A | | | | | | |
| 6 | B | | | | | | |
| 7 | B | | | | | | |
| 8 | B | | | | | | |
| 9 | B | | | | | | |
| 10 | B | | | | | | |

## Prompt A (lama, 1.37.0)

```text
FRONT IDENTITY PORTRAIT: one photo of one fictional adult person

Create one new photorealistic portrait photo of a fictional person. This is a made-up person, not a real or famous person, and must not resemble any celebrity.

Person: A 26-year-old Javanese Indonesian woman with natural Southeast Asian facial features, warm tan brown skin, average proportional build (about 160 cm tall and about 52 kg; keep the body proportions believable, do not exaggerate).
Hair: short curly black hair.
Wearing: a plain black T-shirt, visible from the chest up. The rest of the outfit is not in frame: cream chino trousers, white sneakers. Accessory: a brown leather watch, only if it is visible in this framing.
Expression: friendly and approachable, a very slight closed-mouth smile. Eyes open and looking straight into the lens.

Framing: front view, face and shoulders square to the camera, head to mid-chest, camera at eye level, centered, the whole head and hair inside the frame with a little space above.
Background: plain pure white seamless studio background, nothing else in the frame.
Light: one hard key light from one direction (camera left, about 45 degrees), a crisp natural shadow on the other side of the face, no ring light, no beauty light, no rim light.
Color: neutral white balance, true-to-life skin tone, not yellow, not orange, not gray.
Skin and detail: real natural skin texture as seen by a real camera, no retouching, no airbrushing, no plastic or waxy look. Do not add marks or spots that are not described. Sharp focus on the eyes, realistic hair strands, eyebrows, and fabric weave.
Camera: 85 mm portrait lens look, natural perspective, no wide-angle distortion.
Aspect ratio 3:4, vertical portrait. Output at the highest resolution available.
No text, no letters, no labels, no logo, no watermark, no border, and no frame anywhere in the image.
Only this one person. No sunglasses, no hat, no head covering, no hands near the face, no props.
```

## Prompt B (baru)

```text
FRONT IDENTITY PORTRAIT: one real studio photograph of one fictional adult person

A portrait photograph taken by a professional photographer in a small studio, on a full-frame camera with an 85 mm lens at f/4. The person is a fictional person, not a real or famous person, with no celebrity likeness.

Person: A 26-year-old Javanese Indonesian woman with natural Southeast Asian facial features, warm tan brown skin, average proportional build (about 160 cm tall and about 52 kg; keep the body proportions believable, do not exaggerate).
Hair: short curly black hair.
Wearing: a plain black T-shirt, visible from the chest up. The rest of the outfit is not in frame: cream chino trousers, white sneakers. Accessory: a brown leather watch, only if it is visible in this framing.
Expression: friendly and approachable, a very slight closed-mouth smile, a relaxed face with the small natural asymmetry every real face has. Eyes open, looking into the lens.

Framing: front view, face square to the camera, shoulders relaxed and natural, head to mid-chest, camera at eye level, the whole head and hair inside the frame with a little space above.
Background: plain white seamless paper backdrop about two meters behind the person, so it reads clean white to very light gray and stays a little darker than the lit side of the face. Nothing else in the frame.
Light: one hard key light from one direction, camera left at about 45 degrees and slightly above eye level. The far cheek falls into clear shadow, with a visible shadow under the nose and along the jaw and a crisp shadow edge. Only a little fill, so the shadow side stays darker than the lit side.
Color: neutral white balance, true-to-life skin tone with its natural variation across the forehead, cheeks, and nose.
Skin and detail: real natural skin texture, rendered as sharp as the eyelashes, with fine texture on the cheeks and nose and a light natural sheen on the forehead and nose. Fine baby hairs along the hairline and a few loose flyaway hairs. Individual eyebrow hairs and a visible fabric weave. The skin is not smoothed or retouched.
Focus: sharp on the eyes; the ears and the back of the hair fall off very slightly in focus.
Aspect ratio 3:4, vertical portrait. Output at the highest resolution available.
No text, no letters, no labels, no logo, no watermark, no border, and no frame anywhere in the image.
Only this one person. No sunglasses, no hat, no head covering, no hands near the face, no props.
```

## Putaran 2: resep Aksara (14 Des 2026)

Hasil putaran 1: prompt B lebih baik dari A, tapi masih terlihat seperti pas foto studio
dibanding hasil Character Builder Aksara (Affiliate Studio v2.7, Canvas). Kode Canvas Aksara
dibaca dari halaman share publik. Temuan:

- Model: `gemini-2.5-flash-image-preview` lewat API, rasio diatur lewat `generationConfig`
  (bawaan 9:16), bukan lewat teks prompt.
- Pembuka prompt: `RAW SMARTPHONE PHOTOGRAPHY (SHOT ON IPHONE 17 PRO MAX)` dan "foto asli
  tanpa edit yang diambil orang biasa". Prompt B justru meminta "professional photographer
  in a small studio, full-frame, 85 mm", genre yang di data latih didominasi foto retouch.
- Kulit diminta terang-terangan: "visible pores, peach fuzz, natural asymmetric
  imperfections". Aturan adstudio "tanpa frasa cacat palsu" melarang kata-kata ini.
  Aksara menyeimbangkannya dengan "clear natural skin, no excessive acne".
- Latar bawaan Character Builder: "Latar Hitam Elegan (Premium Studio)". Cahaya bawaan:
  "Soft daylight from window". Semua pilihan cahaya adalah cahaya sehari-hari (jendela,
  flash HP, mendung, minimarket), tidak ada lampu studio.
- Daftar negatif ditaruh di akhir: "studio lighting, softbox, beauty filter, smooth skin,
  professional color grading, highly edited, AI generated look, plastic skin".
- Pose 01 adalah "ultra close-up portrait", jadi wajah mendapat lebih banyak piksel.
  24 pose termasuk profil samping, tertawa, dan senyum lebar; ekspresi lepas ikut membuat
  foto terasa nyata.
- Foto pertama dipakai sebagai acuan wajah untuk foto berikutnya (anchor).

Prompt C mengikuti resep Aksara dengan latar gelap. Prompt D sama persis dengan C, hanya
latarnya putih. Dengan begitu terlihat apakah yang paling berpengaruh itu latarnya atau
resep foto HP dan kulitnya. Uji 5 kali per prompt di mode Gemini yang sama.

| No | Prompt | Mode Gemini | Kulit tidak mulus | Tanpa jerawat atau noda palsu | Terlihat foto asli | Cocok jadi acuan identitas |
|---|---|---|---|---|---|---|
| 11 | C | | | | | |
| 12 | C | | | | | |
| 13 | C | | | | | |
| 14 | C | | | | | |
| 15 | C | | | | | |
| 16 | D | | | | | |
| 17 | D | | | | | |
| 18 | D | | | | | |
| 19 | D | | | | | |
| 20 | D | | | | | |

### Prompt C (resep Aksara, latar gelap)

```text
RAW UNEDITED PHOTO taken by a real person on an iPhone 17 Pro Max, rear camera.

Subject: a fictional 26-year-old Javanese Indonesian woman (not a real or famous person), warm tan brown skin, average proportional build, short curly black hair, wearing a plain black T-shirt. Friendly, relaxed expression with a very slight closed-mouth smile, looking straight into the camera.

Shot: close-up head-and-shoulders portrait, front view, camera at eye level, the whole head and hair in frame.
Background: plain dark charcoal wall a few meters behind her, slightly out of focus, nothing else in the frame.
Light: soft daylight from a window on camera left. The face is lit from one side and falls off gradually into shadow on the right cheek. No studio lights, no flash, no ring light.

Realism: it must look exactly like an authentic, unedited phone photo of a real person. Real skin texture with visible pores, fine peach fuzz on the cheeks, slight natural unevenness in skin tone, natural asymmetry between the two sides of the face, and a few loose flyaway hairs. Clear, healthy skin with no acne. True-to-life colors, neutral white balance, no color grading.

Aspect ratio 3:4, vertical. No text, no watermark.
Avoid: studio lighting, softbox, beauty filter, smooth or airbrushed skin, professional retouching, 3D render, illustration, CGI look.
```

### Prompt D (resep Aksara, latar putih)

```text
RAW UNEDITED PHOTO taken by a real person on an iPhone 17 Pro Max, rear camera.

Subject: a fictional 26-year-old Javanese Indonesian woman (not a real or famous person), warm tan brown skin, average proportional build, short curly black hair, wearing a plain black T-shirt. Friendly, relaxed expression with a very slight closed-mouth smile, looking straight into the camera.

Shot: close-up head-and-shoulders portrait, front view, camera at eye level, the whole head and hair in frame.
Background: plain white wall a few meters behind her, slightly out of focus, nothing else in the frame.
Light: soft daylight from a window on camera left. The face is lit from one side and falls off gradually into shadow on the right cheek. No studio lights, no flash, no ring light.

Realism: it must look exactly like an authentic, unedited phone photo of a real person. Real skin texture with visible pores, fine peach fuzz on the cheeks, slight natural unevenness in skin tone, natural asymmetry between the two sides of the face, and a few loose flyaway hairs. Clear, healthy skin with no acne. True-to-life colors, neutral white balance, no color grading.

Aspect ratio 3:4, vertical. No text, no watermark.
Avoid: studio lighting, softbox, beauty filter, smooth or airbrushed skin, professional retouching, 3D render, illustration, CGI look.
```

Bila C atau D menang, perubahan di aplikasi butuh keputusan Rofik karena menyentuh aturan
yang sudah ada: latar putih dan satu cahaya keras di AGENTS.md (Tokoh dari nol), serta
larangan frasa "visible pores" di uji `test-p14d` dan `test-p14b`. Usulan: kata kulit
dilonggarkan hanya untuk Tokoh dari nol, karena jalur ini tidak punya wajah asli yang harus
dijaga. Jalur foto depan tetap tanpa frasa cacat.

## Keputusan

14 Des 2026: Rofik memilih memasang resep Aksara (prompt C, latar gelap) langsung di aplikasi
tanpa menunggu uji C dan D. Cahaya jendela di aplikasi dibuat lebih lembut daripada prompt C
(kedua sisi wajah tetap terlihat), karena checklist foto sumber Character Sheet menolak
bayangan keras yang menutupi setengah wajah. Tabel putaran 2 tetap berguna untuk memeriksa hasil.
