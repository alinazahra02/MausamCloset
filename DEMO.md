# Mausam Closet: demo script (about 4 minutes)

## The pitch (20 s)
"Every weather app tells you it's 6° this morning. None tells you what to *wear*, or that you'll need to take the shawl off by noon and put it back on at 5. Mausam Closet turns the forecast for any town in Pakistan into outfits: Eastern and Western, for men and women, for your area, delivered on WhatsApp."

## Walkthrough
1. **Outfits first (40 s).** Open the site. "Alina and Ali are dressed for right now in G-9." Switch Morning, Afternoon, Evening and show the shawl going into the tote bag. Switch Eastern and Western, then try a look from the cards.
1a. **Build your own (40 s).** Tap *Build* in the top menu. Pick jeans (skinny), a white tee and sneakers: "Too cold this morning." Add a puffer: "Great choice — carry it in your bag by noon." Press *Wear this*, then upload a face photo so the character looks like you.
1b. **Labels by Claude (20 s).** Press "Ask Claude to name these looks". "Claude reads the clothes and the weather and names each look." The cards and the line under each character change to Claude's names, each with a reason.
1c. **Plan ahead (60 s).** *Event*: "Sara's barat, Lahore, Saturday 7 pm, outdoors" shows the lehenga with a shawl, the feels-like for 7 to 10 pm and an umbrella if rain is likely. *Trip*: Islamabad to Skardu for 4 days builds a packing list (puffer, thermals, road check); send it on WhatsApp. *Laundry*: "Tuesday is the best day to wash; jeans dry by 4 pm." Save two outfits in *My closet* to show the best one rising to the top. Tap اردو to show the Urdu menu.
2. **Cities and map (40 s).** Switch the city to Skardu (snow peaks in the sky) and then Karachi (sea). Switch the map to *Pakistan*. Back in Islamabad, open the map and switch between Temperature and Air quality: "The Margalla Hills are 3–4° colder than Saddar." Tap Margalla Hills: the outfits and headline update. Show Flood risk and the Nullah Lai line.
3. **Alerts and umbrella (30 s).** Point at the smog or rain alert. In the umbrella check, untick Evening: "It only cares about the hours *I'm* outside."
4. **Commute (30 s).** Choose G-11 to Blue Area at 8 am, then switch Car to Bike: "On a bike it feels like 1° with the wind, so wear a windproof jacket, gloves, and tuck your dupatta away from the wheels."
5. **WhatsApp (60 s), the high point.** Sign up with your professor's number (added as a test recipient) → they send `JOIN 1234` → the bot replies with today's outfit. Ask them to type `umbrella`, then `area Bahria`.
6. **Climate (30 s).** "December afternoons here have warmed about 0.3° per decade since 1981. Light-layer days are more common, while smog and flash floods are bigger problems." End on the walk or Metro Bus nudge.

## How it meets the grading criteria
- **Complexity:** an AI step (Claude names each look from its clothes and the weather, with a fixed JSON format, caching and a fallback to built-in names), a scheduled server with a database, a WhatsApp webhook bot with signed requests, a template-based messaging flow, three external APIs (weather, air quality and climate; traffic; WhatsApp), service worker and offline mode, and automated tests.
- **Relevance:** works for 19 Pakistani cities and any searched town, with Islamabad in most detail: sectors, the Margalla Hills, Nullah Lai flooding, smog season, Eastern clothing (khaddar, karandi, shawl, khussa), and the wedding and winter seasons.
- **Utility:** it answers "what do I wear and carry?" in one line, arrives on WhatsApp without opening the app, and warns before floods and smog.

## Architecture
## WhatsApp (1 minute)
Open **WhatsApp** in the menu. Type your number and press **Send me today’s brief**: WhatsApp opens with the outfit, what to carry and any alerts already written; press send. Then scroll to **How the alerts work** and say: "In the full version the server does steps 3 to 5 by itself: it checks the forecast every hour and sends the 7 am brief and urgent alerts. The server is written and tested; it only needs a WhatsApp Business account to go live."

## Two weather sources (30 seconds)
Open **Data** in the menu. Show the three choices (Automatic, Open-Meteo, OpenWeatherMap). Say: "If one weather service goes down, the app switches to the other, and the WhatsApp server does the same." On the hosted site, paste the OpenWeatherMap key and press **Save & test**: it shows both services' current temperatures side by side.

```mermaid
flowchart LR
  U[Phone / browser] -->|opens| W[Website: outfits, map, umbrella, commute, climate]
  W -->|forecast, air quality, 45-yr climate| OM[(Open-Meteo)]
  W -->|sign up, route| S[Alerts server: Cloudflare Worker]
  S -->|every hour| CRON{{Scheduler}}
  CRON -->|7 am brief + urgent alerts| WA[WhatsApp Cloud API]
  WA -->|messages| U
  U -->|JOIN code / today / umbrella| WA -->|webhook| S
  S --> KV[(Subscribers DB)]
  S -->|live traffic| TT[(TomTom)]
  S -->|forecast per area| OM
  W -.->|backup forecast, with key| OW[(OpenWeatherMap)]
  S -.->|backup forecast + /api/owm| OW
  W -->|clothes + weather| C[(Claude: look labels)]
  S -->|clothes + weather| C
```
