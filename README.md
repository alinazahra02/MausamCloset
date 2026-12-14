# Mausam Closet

**Outfits for Islamabad's weather.** A web app that tells you what to wear (Eastern and Western, for men and women) based on the forecast for your area. It also says what to carry and when, sends the outfit to WhatsApp every morning, and warns about floods, smog and heat.

## What's in it
| Feature | What it does |
|---|---|
| Outfits first | Animated characters (Alina and Ali, renamable) dressed for each part of the day. Each has 3 Eastern and 3 Western looks, with layers that go into a tote bag when it warms up. |
| Labels by Claude | "Ask Claude to name these looks" sends each look's clothes, colours and the day's weather to Claude, which writes a short name and a one-line reason for every card (e.g. a khaddar kurta on a rainy 6° morning). On claude.ai it uses the viewer's own Claude account; on the hosted site it goes through the server (step 5). Without either, the built-in names stay. |
| Section menu | A bar at the top with a button for each section (Outfits, Build, Looks, Umbrella, WhatsApp, Commute, Map, Weather, Climate). Tap one to jump there; the bar shows where you are. |
| All of Pakistan | 19 cities (Islamabad, Lahore, Karachi, Peshawar, Quetta, Multan, Faisalabad, Murree, Hyderabad, Sialkot, Abbottabad, Muzaffarabad, Swat, Gilgit, Hunza, Skardu, Bahawalpur, Sukkur, Gwadar), with areas inside the big ones (e.g. Gulberg and DHA in Lahore, Clifton in Karachi). "Find a town" searches any other town in Pakistan. The sky picture changes per city (hills, plains, sea, snow peaks). |
| Area picker + map | The map shows temperature, rain, air quality or flood risk for each area of the city, or for all cities on a Pakistan map; tap a place to dress for it. |
| Build your outfit | Pick each piece yourself: top (kurta, shirt, tee…), fabric, sleeves, bottom (shalwar, jeans skinny/straight/wide, tights…), jacket, coat or shawl, shoes and colours. The app checks it against the morning, afternoon and evening weather and says what to change. "Wear this" puts it on the character. |
| My closet | Save the outfits you really own (with a name). Every day they are checked against the weather, and the one that suits best comes first. "Wear" puts it on the character. |
| Event planner | Wedding, mehndi, dinner, office or day out: pick the city, date and time, indoor or outdoor. It reads the forecast for that hour (up to 16 days ahead, typical weather after that) and suggests a formal Eastern or Western outfit, the right fabric, what to carry (a shawl for arriving, an umbrella) and tips. Events can be saved and shared on WhatsApp. |
| Trip planner | From one city to another for 1–14 days: the forecast for each day there, a packing list with tick boxes (warm layers, rain gear, sunscreen, smog masks, mountain-road check) and a "send the list on WhatsApp" button. |
| Laundry day | The best day this week to wash clothes, and when light and heavy clothes will dry, from temperature, humidity, wind, sun and rain. The 7 am WhatsApp brief includes a laundry line. |
| Urdu | An اردو button switches the menu and section headings to Urdu. |
| Your face on the character | Upload a photo, crop your face, and it goes on Alina or Ali. It stays on your device only. |
| Photo check by Claude | Upload a photo of a real outfit; Claude says what you're wearing, whether it suits today's weather, and up to 3 changes (claude.ai only). |
| Alerts | Strong sun (UV index 8+), heavy rain and flood risk (Nullah Lai in Islamabad, each city's own flood spots elsewhere), smog, heatwave, cold, fog, storms and wind. |
| Umbrella check | Yes, maybe or no for the hours *you* are out, with when the rain starts and an hourly chart. |
| Commute check | Journey time (live TomTom traffic, or an estimate based on rush hour and rain), the weather when you leave and arrive, and what to wear for car, bike, Metro Bus or walking (with wind chill on a bike). |
| WhatsApp | A 7 am outfit brief, urgent alerts, and a chat bot (*today*, *tomorrow*, *umbrella*, *area G-9*, *stop*). Sign-up is confirmed with a code, so nobody can add someone else's number. |
| Climate check | This week compared with the 1991–2020 normal, plus a 45-year trend chart for this month and the warmest years on record. |
| Installable app | Works offline and can send a reminder notification. |

## Folders
- `app.html`: the web app source. Edit this.
- `assets/`: service worker, manifest and icons.
- `docs/`: the built website. Run `./build.sh` after editing.
- `server/`: the alerts server (Cloudflare Worker) for WhatsApp, traffic and scheduled messages. Tests are in `server/test/`.

---

## 1. Put the website online (10 minutes, free)
**Netlify:** go to https://app.netlify.com/drop and drag in the `docs` folder.
**or GitHub Pages:** push this folder to GitHub, then go to Settings → Pages → `main` branch, `/docs` folder.

The website works on its own: weather, the map, alerts, umbrella and commute estimates, climate data and the WhatsApp share button. Steps 2–4 add live WhatsApp messages and live traffic.

## 2. Deploy the alerts server (Cloudflare, free)
```bash
cd server
npm install
npx wrangler login
npx wrangler kv namespace create SUBS     # paste the id into wrangler.toml
npx wrangler deploy                        # prints your URL, e.g. https://mausam-closet.<you>.workers.dev
```
Then rebuild the website with that address and upload `docs/` again:
```bash
MAUSAM_API=https://mausam-closet.<you>.workers.dev ./build.sh
```
Check it at `https://mausam-closet.<you>.workers.dev/api/health`.

## 3. Connect WhatsApp (Meta WhatsApp Cloud API)
1. Go to https://developers.facebook.com, choose **Create app**, pick **Business** type, and add the **WhatsApp** product.
2. In **WhatsApp → API Setup** you get a free **test number**. Add up to 5 recipient numbers there (yours, your professor's).
3. Copy the **temporary access token** and the **Phone number ID**, then run:
   ```bash
   npx wrangler secret put WA_TOKEN
   npx wrangler secret put WA_PHONE_ID
   npx wrangler secret put WA_VERIFY_TOKEN   # make up any password
   npx wrangler secret put WA_APP_SECRET     # App settings → Basic → App secret
   ```
4. Put the test number (digits with country code) in `WA_DISPLAY_NUMBER` in `wrangler.toml`, and redeploy.
5. **Webhook:** in WhatsApp → Configuration, set the callback URL to `https://mausam-closet.<you>.workers.dev/webhook` and the verify token to the value from step 3. Subscribe to **messages**.
6. **Message template** (required for the 7 am message): in WhatsApp Manager → Message templates, create a template:
   - Name `daily_brief`, category **Utility**, language English
   - Body: `Assalam o Alaikum {{1}}! {{2}} Reply TODAY, TOMORROW or UMBRELLA for more.`

   Once it's approved, set `WA_TEMPLATE = "daily_brief"` in `wrangler.toml` and redeploy.

> **Note:** the temporary token expires after 24 hours. For a longer demo, create a permanent token: Business Settings → System users → Generate token with `whatsapp_business_messaging`. Without a template, messages still reach anyone who has messaged the bot in the last 24 hours, which is fine for a live demo.

## 4. Live traffic (TomTom, free developer plan)
Sign up at https://developer.tomtom.com, copy your API key, then:
```bash
npx wrangler secret put TOMTOM_KEY
```
The commute check then shows "Live traffic" instead of "Estimate".

## 4b. OpenWeatherMap as a second weather source (optional, free)
Open-Meteo needs no key and stays the main source. OpenWeatherMap is a backup and a comparison.
1. Sign up at https://home.openweathermap.org/users/sign_up and copy your key from https://home.openweathermap.org/api_keys. A new key can take up to 2 hours to start working.
2. Store it on the server (never commit it or paste it into chat):
```bash
npx wrangler secret put OWM_API_KEY
```
The server then uses OpenWeatherMap whenever Open-Meteo fails, and the page can ask `GET /api/owm?lat=…&lon=…` (cached 10 minutes per place). `/api/health` shows `"openWeatherMap": true`.

Without the server you can also paste your key into the page's **Weather data** section. It is kept only in that browser.

The free plan gives 5 days in 3-hour steps and no UV index, so the app fills in the hours and shows UV as unknown.

## 5. Outfit labels by Claude (optional)
Create an API key at https://platform.claude.com (Settings → API keys), then:
```bash
npx wrangler secret put ANTHROPIC_API_KEY
```
The hosted site then shows the "Ask Claude to name these looks" button. The server calls Claude Opus 5.5 at low effort with a fixed JSON format, keeps each answer for 6 hours (same looks and weather → no new call), and limits each network to 20 requests an hour. One request costs well under one US cent.

## Tests
```bash
cd server && npm test
```
8 tests cover phone-number formatting, the outfit brief, alerts, sign-up and JOIN confirmation, chat commands, webhook signatures, the hourly schedule (a template is used, nothing is sent twice) and live versus estimated traffic.

## Data sources
- Weather, air quality and 45 years of climate records: Open-Meteo (free, no key).
- Map tiles: OpenStreetMap (hosted version). The claude.ai preview uses a hand-drawn schematic map instead.
- Traffic: TomTom Routing API.
- Flood risk is this app's own indicator from forecast rain. It is not an official warning; it links to PMD and NDMA.
