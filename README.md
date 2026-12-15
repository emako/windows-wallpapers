# Windows Wallpapers

An archive of Windows desktop wallpapers from XP through Windows 11, plus Surface, Insider, and a few GitHub desktops. The site shows a resized preview. Download saves the original file from this repository.

Browse the gallery: <https://emako.github.io/windows-wallpapers/>

525 images, about 840 MB of originals.

## Collections

| Folder | What it holds |
| --- | --- |
| `Windows-XP` | Bliss, Azul, and the other XP desktops |
| `Windows-Vista` | The numbered Vista set |
| `Windows-7` | RTM and beta packs, plus revived editions with and without the logo |
| `Windows-8` | The Windows 8 set |
| `Windows-10` | The Windows 10 hero image |
| `Windows-11` | Bloom, Captured Motion, and other Windows 11 wallpapers |
| `Windows-11-Themes` | Dark and light 4K theme wallpapers |
| `Windows-11-Store-Themes` | Wallpapers gathered from Windows 11 store themes |
| `Insider-10th` | 10th anniversary, dark and light, standard and wide |
| `Insider-11th` | 11th anniversary, dark and light |
| `Insider-12th` | 12th anniversary color variants |
| `Microsoft-50th` | Mahjong, Solitaire, and other 50th-anniversary scenes |
| `Surface-Laptop-3` | Surface Laptop 3 series |
| `Surface-2026` | Surface Laptop Ultra |
| `Horizons` | Windows 365 and Windows Horizon, light and dark |
| `Dreamscape` | Core, productivity, creator, gaming, and performance |
| `Ethereal-Motion-Light` | Light frames from Ethereal Motion |
| `Ethereal-Motion-Dark` | Dark frames from Ethereal Motion |
| `Abstract-Dreamscapes-Mobile` | Abstract scenes framed for phone screens |
| `Immersive-Hues` | Platform, Trust, and color studies |
| `Nostalgic-Scenes` | Clippy, Paint, Solitaire, and a nostalgic Windows scene |
| `github-policy-news-and-insights` | GitHub desktop images |
| `github-copilot-is-moving-to-usage-based-billing` | The GitHub invertocat mark |

## Rebuild the gallery

GitHub Pages serves the `docs/` directory. After adding or renaming images, rebuild the previews and `docs/manifest.json`:

```
py -3 scripts/build_gallery.py
```

The script only sees files Git already tracks, so `git add` new wallpapers first. It needs Python 3.10 or newer and [Pillow](https://pypi.org/project/Pillow/).

Originals stay in the collection folders. `docs/previews/` holds JPEG previews up to 1600 px on the long edge.

## License

Wallpaper files and the previews made from them stay with their copyright holders, principally Microsoft and, for the GitHub images, GitHub. This repository does not license those files.

The gallery source in `scripts/` and `docs/` (the page, script, stylesheet, and favicon) is under the MIT License. See [LICENSE](LICENSE).
