# Tower Bridge

**A detailed 3D recreation of London's Tower Bridge on a misty early morning, running in a web browser.**

Walk across the road, climb the towers, look down through the glass floors, or fly around the outside and see it from every angle.

### [Play it in your browser](https://quadmonkey.github.io/tower-bridge/)

![Tower Bridge at sunrise, seen across the river](docs/fly.jpg)

> **Free for personal and other non-commercial use.** Please don't change it, share copies or use it commercially. See [Licence](#licence).

## What you can do

- **Walk:** follow the pavements, take the stairs or lift up the towers, and cross both high walkways.
- **Fly:** circle the outside of the bridge, from road level to above the towers.
- **Go underground:** follow the blue line to the Engine Rooms, with their boilers and moving steam engines.
- **Learn as you go:** 20 information points tell the story of the bridge and the landmarks around it.

| | |
|---|---|
| ![The north tower from the pavement](docs/pavement.jpg) | ![The bridge from the air](docs/air.jpg) |
| ![A high walkway with its glass floor](docs/walkway.jpg) | ![The staircase inside a tower](docs/halfway.jpg) |
| ![The steam engines in the Engine Rooms](docs/engines.jpg) | ![The high walkways from the river](docs/river.jpg) |

## What makes it look real

- **Weathered stone, steel and slate,** coloured to match reference photos.
- **A moving river** with ripples and, on High, reflections of the bridge.
- **Mist, cloud and low sun** over a London skyline built from map data.
- **Ray-traced indoor light,** worked out in advance so it runs smoothly.
- **Sound** for the river, wind, gulls, engines and footsteps on each surface.

## Controls

| | Computer | Phone or tablet |
|---|---|---|
| Move | `W` `A` `S` `D` or arrow keys | Left stick |
| Look | Mouse | Right stick, or drag |
| Go faster | `Shift` | Push the left stick all the way |
| Use lifts and information points | `E` | Tap the button or the **i** |
| Fly up or down | Look up or down and move, or `Space` / `C` | Look up or down and move |
| Menu | `Esc` | Menu button |

The menu has graphics quality, volume, look sensitivity and head movement settings, and lets you switch between walking and flying.

## Running it

You need [Node.js](https://nodejs.org) 20.19 or later in version 20, or 22.12 or later.

**Windows:** double-click `Start Tower Bridge.bat`. The first start needs an internet connection to install what it uses.

**Any system:**

```
npm ci
npm run play
```

Then open http://localhost:5173.

## What it needs

- A current browser with WebGL 2, such as Chrome, Edge, Safari or Firefox. iPhones and iPads need iOS 16.4 or later.
- **High** quality suits a computer with good graphics. If it feels slow, choose **Medium** or **Low** in the menu.
- Phones automatically get a lighter version, with a first download of about 8 MB.

It has been tested in Chrome and Edge on a Snapdragon Windows laptop, where High ran at 71 to 83 frames a second outdoors at 1920 x 1080. It hasn't yet been tested on Intel or AMD computers.

## What's in this repository

| | |
|---|---|
| `index.html` | The page, start screen and menu |
| `src/` | The code |
| `public/` | Models, textures, sounds, map data and tour text |
| `docs/` | The pictures on this page |
| `Start Tower Bridge.bat` | One-click start for Windows |

Made with [Three.js](https://threejs.org), [Vite](https://vite.dev) and [Blender](https://www.blender.org), with help from AI tools.

## Licence

Copyright (c) 2026 [QuadMonkey](https://github.com/QuadMonkey), under the [PolyForm Strict License 1.0.0](LICENSE.md). This is not open source.

- **You may** use it for non-commercial purposes, such as playing it, studying it or using it in a school or charity.
- **You may not** use it commercially, change it, build something new from it, or share or publish copies of it.

This is only a summary; the [full licence](LICENSE.md) is what counts. To ask for permission to do anything else, open an issue. Third-party material keeps its own terms, listed in [CREDITS.md](CREDITS.md).

## Disclaimers

- **Non-affiliation:** This is an independent, fan-made 3D recreation of Tower Bridge, London. It is not affiliated with, endorsed by, sponsored by or connected to the City of London Corporation, City Bridge Foundation (Bridge House Estates) or Tower Bridge, the official attraction. Names, signs and emblems appear only to depict the real place and belong to their owners.
- **Accuracy:** It is modelled on the real landmark but intended for visualisation, education and entertainment only. It is not an exact architectural survey, some areas are simplified or estimated, and it must not be used for engineering, structural or navigational purposes.
- **Third-party assets:** The 3D models were made for this project. The surrounding city uses OpenStreetMap data, and some textures, the sky and most sounds are based on public domain (CC0) sources. All are listed in [CREDITS.md](CREDITS.md).
- **No warranty:** This project is provided "as is", without warranty of any kind.
