# Sunrise & Seasons

Explore the next twelve months of sunrise times on a Home Assistant dashboard. Hover, tap or drag across the chart to read a date and local time. With the chart focused, use the arrow keys to move one day or Home and End to jump to either edge.

The orange marker starts the year at today. Dashed lines mark astronomical season changes. The panels show today, tomorrow, the earliest and latest sunrise, the next equinox or solstice and the calendar days remaining.

<!-- ha-marketplace:exclude-start -->

## Install from Home Assistant Marketplace

**Home Assistant 2026.11 and later** includes Marketplace. Open Sunrise & Seasons directly with the button below.

[![Open Sunrise & Seasons in Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=dodavies&repository=ha-sunrise-seasons-card&category=plugin)

1. Select your Home Assistant instance if prompted.
2. Confirm the repository if asked, then select **Install**.
3. Follow any browser reload prompt, then [add the card to your dashboard](#add-a-card).

You can also go to **Settings → Marketplace → Add from link** and paste the repository URL below. Choose **Dashboard card or plugin** if prompted.

```text
https://github.com/dodavies/ha-sunrise-seasons-card
```

## Legacy installation with HACS

For Home Assistant versions before 2026.11 with HACS installed, use the same repository URL.

1. Open HACS, then the three-dot menu and **Custom repositories**.
2. Paste the URL, choose **Dashboard** (called **Lovelace** in older versions), and add it.
3. Find **Sunrise & Seasons**, download the release and refresh the browser. If automatic resource registration is disabled, add the following JavaScript module in dashboard resources.

```text
/hacsfiles/ha-sunrise-seasons-card/ha-sunrise-seasons-card.js
```

## Manual installation

Download the JavaScript file from Releases. Put it in the Home Assistant configuration directory under `www/`. Add `/local/ha-sunrise-seasons-card.js` as a JavaScript module in dashboard resources. Refresh the browser. Use only one installation method.

<!-- ha-marketplace:exclude-end -->

## Preview

Both screenshots use a fictional observer, a simulated clock in 2032 and a generic theme.

![Light desktop graph and all six summaries](docs/light.png)

![Dark phone layout](docs/dark.png)

## Add a card

Edit a dashboard, add a Manual card and paste this YAML.

```yaml
type: custom:sunrise-seasons-card
```

For a custom heading, use this example.

```yaml
type: custom:sunrise-seasons-card
title: First light
```

The required `type` selects the card. The optional `title` string defaults to **Sunrise & Seasons**. A wide or panel view gives the month labels more room.

## Operation and privacy

Requires a current Home Assistant frontend and a modern browser supporting SVG, ResizeObserver and Intl time zones. No other custom cards, entities, automations or backend components are needed.

The card reads latitude, longitude, elevation and time zone from Home Assistant in memory. It uses no network requests, telemetry, geolocation prompts or persistent storage. A daily refresh follows the configured time zone, including daylight saving transitions. The chart also updates at each season change. The device clock must be accurate.

Sunrise uses NOAA solar equations with standard refraction and an elevation adjustment. Season boundaries use Meeus chapter 27 and an estimate of terrestrial time minus universal time. Southern hemisphere seasons are reversed. Times use a 24-hour clock and omit seconds. The countdown uses local calendar dates. On the day a season starts, the card shows its local start time until the event, then counts down to the following season.

Predictions assume an unobstructed horizon. Terrain and weather can change observed times. This version requires absolute latitude below 66 degrees and sunrise on every date in the interval. If the card shows a location warning, check the installation location and time zone.

## Maintenance

The file in `dist/` is the complete source and installable module. Run `node --test` with Node.js 22 or newer. No package installation is required. Version tags trigger tests and package the module with a SHA-256 checksum.

For default HACS listing, first verify custom installation on the public repository, run Validate including the HACS plugin check without ignores, then publish a full release after successful validation. Follow the HACS default repository instructions for an alphabetical entry in the plugin list. Listing is a separate manual submission.

MIT licensed. See LICENSE and CHANGELOG.md.
