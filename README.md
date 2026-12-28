# Lumino One

Live: https://lumino-main.vercel.app

The `public` folder is the website; nothing else in here is shown to visitors.

To put a change online: push it to `main`, then make a new production deployment of the Vercel project `lumino` from this repository. If you connect this repository in Vercel (project, Settings, Git), that happens by itself with every push.

## public
The finished site. There is no build step: Vercel shows the `public` folder as it is.
To try it on your computer, open a terminal in `public/` and run `npx serve`.

| File | What you change there |
| --- | --- |
| `index.html` | every word on the page, and which photo goes where |
| `shots.js` | the camera angle of each shot (`WIDE` for computers, `TALL` for phones, tablets and nearly square windows; each `TALL` shot has a short and a tall layout, and the real screen lies in between), when each shot arrives (`TIME`), and how it travels between them (`MOVES`) |
| `styles.css` | sizes, colours, positions |
| `camera.js` | materials and light of the 3D camera |
| `leather.js` | the leather grain |
| `reel.js`, `film/` | the same camera film as finished pictures, for computers whose browser has no 3D graphics. Draw them again with `python tools/film.py` after changing the camera or its shots |
| `img/share.jpg` | the picture shown when someone shares the link |
| `img/` | photos: replace a file with one of the same name |

### Phones and tablets
The rules are in `styles.css` under "upright screens": `--ys` and `--yt` place the words in the short and the tall layout. On touch screens a flick always ends on a whole scene (`stops` and `land` in `main.js`), and a finger can turn the floating camera.

The reserve form checks the email and shows a message. It does not send anything yet.

The Blender files of the camera are in the download, not in here.

## Credits
Photos, cropped: Radu Galan (cyclists), the5heepdev (forest path), Manuel Arslanyan (lake), William Beckwith (fishing boat), Artem Kavalerov (street in Maastricht), all CC BY-SA 4.0. The desert photo is CC0. All other pictures come from your own artwork.
Fonts: Google Sans, Inter Tight, Hubot Sans, Caveat, all SIL Open Font License (texts in `public/fonts/`).
Code: three.js and Lenis, both MIT License.

## Copyright
Design, 3D and code © 2026 Shripaad Koduri. All rights reserved. See `LICENSE.txt`. The line at the bottom of the website is in `index.html` (`own`).
