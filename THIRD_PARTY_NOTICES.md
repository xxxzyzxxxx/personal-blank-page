# Third-party resources

## Earth imagery

NASA / Goddard Space Flight Center, Blue Marble project (Reto Stöckli and collaborators).

Original texture: https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57730/land_ocean_ice_2048.jpg

Usage guidance: https://www.nasa.gov/nasa-brand-center/images-and-media/

NASA-produced imagery is generally not subject to copyright in the United States. Follow NASA media guidelines, preserve credit and do not imply endorsement. NASA insignia and third-party content have separate restrictions. ORBIT uses no NASA logo. The original image is stored locally; rendering adds cyan lighting and a geodetic overlay.

Night lights textures: NASA Earth Observatory / NASA Goddard Space Flight Center, *VIIRS Black Marble* (2016 composite, fetched through NASA GIBS and resampled to 2048 × 1024 by `scripts/build-black-marble.mjs`) with *Earth at Night* (2012) as a fallback.

https://earthdata.nasa.gov/about/esdis/esdis-significant-achievements/black-marble
https://svs.gsfc.nasa.gov/30003/

The locally stored night-lights images are used to place amber city-light points and to shade the dark surface.

## Live layers (optional, fetched at runtime)

Cloud cover: NASA GIBS, *MODIS/Aqua Corrected Reflectance True Color* (daily composite, two most recent complete UTC days). Only a cloud mask is derived from the imagery; the imagery itself is not shown.

https://worldview.earthdata.nasa.gov/?layer=MODIS_Aqua_CorrectedReflectance_TrueColor

Aurora: NOAA Space Weather Prediction Center, *OVATION Aurora 30-minute Forecast* (JSON). The probability grid drives a polar aurora layer on the night side.

https://www.swpc.noaa.gov/products/aurora-30-minute-forecast

NASA and NOAA material is generally not subject to copyright in the United States; credit is preserved and no endorsement is implied. Both layers are switched off by default through the settings toggle, are cached in the browser and silently disappear when unreachable.

## Marcellus (title font)

Marcellus by Astigmatic (Brian J. Bonislawsky), Latin subset served from `public/fonts/marcellus-latin.woff2`. SIL Open Font License 1.1.

https://fonts.google.com/specimen/Marcellus

## Three.js 0.186.0

MIT License. Copyright Three.js authors.

https://github.com/mrdoob/three.js

Local license: public/vendor/three/LICENSE

The same MIT license covers the locally included postprocessing and shader addons
from Three.js 0.186.0. They implement environment lighting, bloom, tone mapping
and multisampled rendering; files are stored under public/vendor/three/addons/.

## Landmark card images

The fifteen city card images under public/landmarks/<city>/01.png are concept
illustrations generated for this project. Fourteen were made with an image
generation tool at project start; the Moscow image (Saint Basil's Cathedral) was
regenerated on 2026-12-09 from the same prompt through Pollinations
(https://pollinations.ai, FLUX model, free tier), cropped to remove the
service's watermark. No third-party photograph, scan or 3D model is distributed.

## MediaPipe Tasks Vision 0.10.32

Apache License 2.0. Copyright Google LLC.

https://github.com/google-ai-edge/mediapipe

https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE

Model: Google MediaPipe Hand Landmarker, float16, version 1.

https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task

Model documentation: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker

No model was trained or modified for this project. Keep upstream notices with redistributed files.

## Iconoir 7.12.1

MIT License. Copyright Luca Burgio.

https://github.com/iconoir-icons/iconoir

Local license: public/vendor/iconoir/LICENSE
