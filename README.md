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
- Can remind you every evening to check (the web page does this through your calendar)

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

## Evening email (optional)

When this is hosted on Vercel, `api/evening.mjs` can email you tonight's rug between 5 and 6 pm UK time. It sends from a Gmail account that has 2-Step Verification.

Add these in Vercel under Settings > Environment Variables, for Production. Never put them in the code.

| Name | Value |
|---|---|
| `GMAIL_USER` | The Gmail address to send from |
| `GMAIL_APP_PASSWORD` | An [app password](https://myaccount.google.com/apppasswords) for that account, not its normal password |
| `CRON_SECRET` | A long random value, such as the output of `openssl rand -hex 32` |
| `PEOPLE` | Who gets an email, as in the example below |

```json
[
  { "email": "you@example.com", "horse": "Bella", "place": "Newmarket, Suffolk" },
  { "email": "friend@example.com", "horse": "Star", "place": "Hexham, Northumberland",
    "limits": { "none": 15, "fleece": 10, "light": 5, "mid": 0 } }
]
```

`horse` and `limits` are optional. Changes to these values need a redeploy. The emails don't use the settings chosen on the web page or in the app.

To send the emails straight away as a test:

```
curl -H "Authorization: Bearer YOUR_CRON_SECRET" "https://YOUR-SITE.vercel.app/api/evening?test"
```

To change the time, edit `SEND_HOUR` in `lib/evening.mjs` and the two UTC hours in `vercel.json`. Run `npm install` and `npm test` in this folder to check changes.

## Privacy

There is no account. Your chosen place, settings, and your horse's name and photo stay on your phone, or in your browser for the web page. If you set up the evening email, the addresses, horse names and places you enter are stored in your Vercel project. Town searches and the location's coordinates are sent to Open-Meteo to get the forecast. When you use your phone's location, the coordinates are first rounded to about 1 km.

## Credits

Weather by [Open-Meteo](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
