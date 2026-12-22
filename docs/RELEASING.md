# Selling and updating Ledgerwren

## Before your first sale

1. **Keep two repositories.** This one holds the code and should be private. `ledgerwren-downloads` is public and holds only the finished installers, because customers' apps download from it. Its address is `updateRepo` in `app/js/config.js`, and it's built into every copy you give out, so never rename, delete or hide that repository.
2. **Check the name.** Search for "Ledgerwren" in the trademark registers where you'll sell, or choose another name.
3. **Get a Windows code-signing certificate.** Without one, Windows shows "Windows protected your PC" when people install.
4. **Set up payment.** Open an account with a checkout service, then put your checkout page in `buyUrl` and your help page in `supportUrl`, both in `app/js/config.js`. The Buy buttons appear once `buyUrl` is filled in.
5. **Have someone qualified look over** your privacy policy, terms of sale and sales tax.

## Keys to keep safe

| File | Why it matters |
| --- | --- |
| `secrets/android-release.jks` and its password in `android/keystore.properties` | Signs the Android app. If you lose it, phones will refuse every future update. |
| `secrets/licence-private.json` | Makes licence keys. Anyone who has it can make free ones. |

Git ignores these files, so they are only on the computer that made them. Keep two copies somewhere safe, such as a password manager and a USB stick. Never put them in the code or send them by email.

## Make a licence key for a customer

```
npm run licence -- make "Customer Name" complete
npm run licence -- make "Customer Name" personal
npm run licence -- make "Customer Name" complete 2027-12-31    # stops working after this date
```

`personal` covers everything except business, rental and invoices. `complete` covers it all. People get 30 days free first. After that they can still open, export and back up their budget, but need a key to change it.

## Send out a new version

1. Change `version` in `package.json`, for example to `1.0.1`.
2. Write what changed in `docs/WHATS-NEW.md`. People see this in the app.
3. Commit, then push a matching tag:

   ```
   git tag v1.0.1
   git push origin v1.0.1
   ```

4. GitHub builds both apps and puts them in a **draft release** in `ledgerwren-downloads`. Open its Releases page, try both files, then press **Publish release**.

Windows and Android copies check for updates when they open and every six hours. They download the new version and ask before installing it.

### One-time setup for step 4

In the GitHub repository, open **Settings → Secrets and variables → Actions** and add:

| Secret | Value |
| --- | --- |
| `DOWNLOADS_TOKEN` | Lets this repository put files in `ledgerwren-downloads`. On GitHub, open **Settings → Developer settings → Fine-grained tokens**, make one for `ledgerwren-downloads` only, and give it **Contents: Read and write** |
| `ANDROID_KEYSTORE_BASE64` | The output of `base64 -w0 secrets/android-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | `storePassword` from `android/keystore.properties` |
| `WINDOWS_CERTIFICATE`, `WINDOWS_CERTIFICATE_PASSWORD` | Your code-signing certificate, once you have one |

`ledgerwren-downloads` needs at least one file in it, such as a README, before it can hold a release.

You can also do step 4 by hand: make a release in `ledgerwren-downloads` tagged `v1.0.1` and add the `.exe`, its `.blockmap`, `latest.yml`, the `.apk` and `android.json` from the `dist` folder.

## Android outside Google Play

People download the `.apk`, and Android asks them to allow it the first time. Google is also starting to require that developers verify who they are before their apps can be installed this way. [Google's page on developer verification](https://support.google.com/android-developer-console/answer/16561738) has the dates for each country.

For Google Play, `npm run build:android -- play` makes a copy without the built-in updater, because Google Play does the updating. That copy also hides the Buy buttons, as Google Play has its own rules about payments.

## Things to check each year

- **Mileage rate.** The business rate is a setting in the app. Check the IRS rate each January.
- **Tax forms.** The tax screen sorts spending by form line. Check that the lines still match the current forms.
