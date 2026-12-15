# Planet Pal

A free, unofficial fan-made companion app for Windows for the cozy life sim **Petit Planet**.

Everything in one place: furniture, clothing, fish, insects, crops, recipes, characters, islets, shops and prices, plus guides, reference tables, a collection tracker and a daily checklist. It also has a small always-on-top search window you can pop up while you play.

## Download

Go to the [latest release](../../releases/latest) and pick one file:

| File | Size | Needs |
|---|---|---|
| `PlanetPal.exe` | about 64 MB | Nothing. Just run it. |
| `PlanetPal-Lite.exe` | about 5 MB | The free [.NET 8 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/8.0) from Microsoft. Windows offers the download if it is missing. |

Windows 10 or 11, 64-bit. There is no installer: double-click the file.

The first time you run it, Windows may show "Windows protected your PC" because the app is not signed by a company. Click **More info**, then **Run anyway**.

## What it does

- **Browse and search** about 3,000 entries, each with a picture, prices, where to find it and what it is used for.
- **Economy:** full price list, every shop shelf, Greenmarket price ranges and weeks, and what crafting earns.
- **World:** every islet with its creatures and specialties, a Starsea map, and a "where to find" table.
- **Today:** the season, the daily reset countdown and which limited creatures can appear right now.
- **Track your collection** with one click per item, and save or load your list as a file.
- **Overlay:** press Ctrl+Alt+P for a small search window that stays on top of the game.
- **Update data** from Settings when the game gets new content.

## Playing fair

Planet Pal is an ordinary window. It never reads the game's memory or network traffic, never looks at the game's screen and never sends input to the game.

## Credits and notices

- Game data, guides and pictures come from the [Miracle Parade](https://miracleparade.com) community wiki and its public API. Thank you to its editors.
- Extra notes were collected from fan guides; each table in the app lists its sources.
- Planet Pal is not affiliated with or endorsed by HoYoverse or COGNOSPHERE. It is free and non-commercial.
- © COGNOSPHERE. All other property not derived from Petit Planet, and all rights, title, and interest therein (including intellectual property rights), belong to their respective rights holders.

## Building it yourself

You need Node.js and the .NET 8 SDK.

```powershell
.\build.ps1 -Fetch
```

This downloads the current data, builds the app and writes `dist\PlanetPal.exe`.
