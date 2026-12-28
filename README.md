# Rug my horse

Which rug does your horse need tonight? Choose where your horse is, and the app picks a rug from the average temperature overnight.

There are two versions:

- **Phone app** for iPhone and Android, in [`mobile/`](mobile/), built with React Native and Expo
- **Web page** in [`index.html`](index.html), a simpler version that opens in any browser

## What the phone app does

- Finds your horse's location by town search or your phone's location, and remembers it
- Saves 7 days of forecast, so both versions work without a connection
- Shows tonight's rug, the average temperature and the coldest hour
- Shows the temperature for each hour of the night
- Lets you change the temperature for each rug and the hours that count as night
- Shows your horse's name and photo, if you add them
- Can remind you every evening to check

These are the starting temperatures, which you can change in Settings:

| Average overnight | Rug |
|---|---|
| 15°C and above | No rug |
| 10 to 15°C | Fleece |
| 5 to 10°C | Light weight |
| 0 to 5°C | Mid weight |
| Below 0°C | Heavy weight |

The average doesn't allow for rain, wind, clipping or shelter, so use your own judgement too.

## Run the phone app

You need [Node.js](https://nodejs.org/) 22.13 or later, and [Expo Go](https://expo.dev/go) with SDK 58 on your phone.

```
cd mobile
npm install
npx expo start --go
```

Scan the QR code with your phone. To install the app properly, see the [app's README](mobile/README.md).

## Privacy

There is no account. Your chosen place, settings, and your horse's name and photo stay on your phone, or in your browser for the web page. Town searches and the location's coordinates are sent to Open-Meteo to get the forecast. When you use your phone's location, the coordinates are first rounded to about 1 km.

## Credits

Weather by [Open-Meteo](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
