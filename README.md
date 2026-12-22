# Ledgerwren

A budgeting and money app for Windows and Android. "Ledgerwren" is a working name.

It covers everyday budgeting, bills, forecasts, goals, debt payoff, investments, reports, business and rental books, invoices, mileage and tax-time summaries. Each person's budget lives in one encrypted file on their own device. There is no account to make and no server to run.

## What's here

| Folder | What it holds |
| --- | --- |
| `app/` | The app itself: every screen and all the money rules. Windows and Android both use it. |
| `desktop/` | The Windows part: window, files, reminders, updates. |
| `android/` | The Android part: files, fingerprint, reminders, updates. |
| `scripts/` | Tools for building the apps and making licence keys. |
| `test/` | Checks for the money rules, every screen, and real installs and updates. |
| `docs/RELEASING.md` | How to sell it, sign it and send out a new version. |

## Try it on your computer

You need [Node.js](https://nodejs.org) 24 or newer.

```
npm install
npm start
```

## Build it

```
npm run build:win        # dist/Ledgerwren-Setup-<version>.exe
npm run build:android    # dist/Ledgerwren-<version>.apk (needs Java 21 and the Android SDK)
```

## Check it

```
npm test                 # money rules
npm run test:app         # clicks through every screen
npm run test:desktop     # the desktop app and its files
```

Every push also installs, uses and updates the app on a real Windows machine and an Android phone emulator.
