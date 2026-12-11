/**
 * APP SETTINGS — the one file to change the name and colours.
 *
 * Change a value here, save, and the whole app follows: the install name,
 * the browser tab, every screen, and the colours.
 *
 * Colours are written as hex codes, like "#1FB5A8". To pick new ones, search
 * the web for "colour picker", choose a colour, and copy its hex code.
 */
export const appSettings = {
  /** The full name shown on the welcome screen and when installing. */
  name: 'Truckie Health',

  /** The short name shown under the icon on the phone's home screen. Keep it under 12 letters. */
  shortName: 'Truckie',

  /** One line shown under the name on the welcome screen. It says what the app is for. */
  tagline: 'Sleep better. Feel better. Stay on the road.',

  /**
   * true  = this is a demo. A "Demo: fake data only" strip shows on every screen.
   * false = the real thing. Only change this after the launch checklist is done.
   */
  demoBuild: true,

  /** The language the app starts in. More can be added in src/locales/. */
  defaultLocale: 'en-AU',

  colours: {
    /** The main brand colour: buttons, links and highlights. */
    brand: '#1FB5A8',
    /** Text that sits on top of the brand colour. */
    onBrand: '#04211E',

    /** Night theme (the default, easy on the eyes in a dark cab). */
    dark: {
      background: '#0B1014',
      surface: '#151C22',
      surfaceRaised: '#1E2730',
      border: '#2F3C48',
      text: '#F2F5F7',
      textMuted: '#A9B6C1',
    },

    /** Day theme (for bright sun). */
    light: {
      background: '#F4F6F8',
      surface: '#FFFFFF',
      surfaceRaised: '#EAEFF3',
      border: '#C9D2DA',
      text: '#10181F',
      textMuted: '#4B5A67',
      /** A darker brand colour, so it can be read on white. */
      brand: '#0B766C',
      onBrand: '#FFFFFF',
    },

    /**
     * Traffic lights. These three colours are ONLY ever used to mean
     * "good", "keep an eye on it" and "act on this". Do not reuse them for
     * decoration, or the lights stop meaning anything.
     */
    lights: {
      green: { dark: '#3DDC84', light: '#17803F' },
      amber: { dark: '#FFB020', light: '#A85F00' },
      red: { dark: '#FF6259', light: '#C62828' },
      /** Shown when there is not enough information for a light. */
      none: { dark: '#7C8B98', light: '#6B7A87' },
    },

    /** One accent colour for each of the five health areas. */
    areas: {
      eat: { dark: '#E0B589', light: '#8A5A22' },
      move: { dark: '#60A5FA', light: '#1D5FB8' },
      sleep: { dark: '#8B93FA', light: '#4338CA' },
      mind: { dark: '#C084FC', light: '#7E22CE' },
      checkups: { dark: '#F9A8D4', light: '#B0206A' },
    },

    /**
     * Line colours for the history charts (first line, second line).
     * These were checked for colour-blind safety on both backgrounds. If you change them,
     * re-check, and never use the traffic-light colours here.
     */
    chart: {
      series1: { dark: '#338CED', light: '#257DE0' },
      series2: { dark: '#E76624', light: '#F47230' },
    },

    /**
     * The Stops map: the sea, the land, and a pin colour for each kind of stop.
     * Each kind of stop also has its own shape and symbol, so colour is never the only clue.
     * Roads and place names take their colours from the night and day themes above.
     * Never use the traffic-light colours here.
     */
    map: {
      sea: { dark: '#081219', light: '#CFE0EC' },
      land: { dark: '#18222B', light: '#F8F8F4' },
      rest: { dark: '#7CC4FF', light: '#1D5FB8' },
      services: { dark: '#D4B3FF', light: '#6D28D9' },
      fuel: { dark: '#EBC591', light: '#80531D' },
    },
  },

  /** Road safety: the "Are you parked?" check. */
  parkedCheck: {
    /** Ask again if the app has been closed or in the background for this many minutes. */
    askAgainAfterMinutes: 5,
    /**
     * "Near me" on the Stops map reads the phone's location. If the phone says it is moving
     * faster than this (km/h), the "Are you parked?" question comes back.
     */
    movingKmh: 15,
  },

  /** Features that can be switched on or off without touching anything else. */
  features: {
    /**
     * The AUSDRISK diabetes risk questions are Australian Government copyright.
     * true  = the questions are built into the app (needs the department's permission).
     * false = the app links to the official online tool and the driver records their score.
     */
    ausdriskInApp: true,

    /** Show the demo on the welcome screen: the made-up driver ("See a driver one month in") and, with demoFreshStart below, a fresh start. */
    demoMode: true,

    /** The Stops tab: a map of real rest areas, service centres and fuel stops. */
    stopsMap: true,

    /**
     * "Near me" on the Stops tab: sorts stops by distance using the phone's location.
     * The location is used on the phone only. It is never saved and never sent anywhere.
     */
    nearMe: true,

    /**
     * Lets a driver switch on street detail for the Stops map (off until they agree).
     * When it is on, map pictures are fetched from the address in "links.streetTiles" below,
     * so that service sees the phone's internet address and the area being looked at.
     * false = the switch is hidden and the map never fetches anything.
     */
    onlineStreetDetail: true,

    /**
     * The two guided steps in the day's steps ("More for today"): step 1 (check in) and step 2
     * (stretch) each open a screen that walks the driver through it, and a finish screen shows
     * what the day earned.
     * (Drivers never see the words "pit stop". It is only this switch's name.)
     * false = the check-in is answered in the list itself, the day has no stretch step,
     * and the day's tip shows under the list instead.
     */
    pitStop: true,

    /** The lap of Australia: points move the driver along a real route around the country. */
    lapOfAustralia: true,

    /** Moving pictures for the steps of each routine. false = a still picture. */
    animatedRoutines: true,

    /**
     * The snore check on the Body check screen: a few yes-or-no questions about snoring and
     * tiredness (signs of sleep apnoea). It gives no diagnosis. Only the result is saved.
     */
    snoreCheck: true,

    /**
     * "My GP list": keeps track of what the app has suggested a GP visit about, and lays the
     * visit out as four numbered steps (book, take your numbers, questions to ask, say when you
     * have been). Its reminder shows on Today, straight under the three lights.
     */
    gpList: true,

    /**
     * Built for the long haul: the yearly checks and the monthly service, offered one at a time
     * on Today when they are due again; the no-guilt welcome back after a break; the first-week
     * goal on the stretch's finish screen; and the "due" notes on Body check.
     */
    longHaul: true,

    /** The "Why it is built this way" page under Settings: what the research says, in plain words. */
    evidencePage: true,

    /**
     * The "Free phone coaching" screen: free health coaching lines that state governments
     * already pay for. The app only lists them. It has no arrangement with any of them.
     */
    phoneCoaching: true,

    /**
     * The starting check: when a driver first opens the app it asks about their last sleep and
     * the snore check questions, and shows "Where you stand". After that Today offers the other
     * checks one at a time (diabetes risk, then blood pressure).
     * false = set-up is only consent and the usual week (and picking a program, when the three
     * lights below are switched off).
     */
    startingCheck: true,

    /**
     * The groups on Body check (Sleep, Diabetes risk, Blood pressure): each group shows one
     * light, the worst light of the numbers in it. The check-in also asks for last night's sleep
     * hours with one tap. With the three lights below switched off, Today shows the lights in
     * one quiet row under the day's steps.
     * false = Body check is one plain list, and the check-in does not ask for hours.
     */
    whereYouStand: true,

    /** The "Tired right now?" button on Today: stop and rest, a short nap, and the way to the snore check. */
    tiredNow: true,

    /**
     * The three lights: the Today screen is built around Sleep, Diabetes risk and Blood pressure.
     * A new driver does three checks, one at a time (about six minutes in total, once). Each
     * check turns into a light. After that Today shows the three lights and "your one change
     * this week", ticked with one tap a day. The daily check-in, the stretch and the three
     * small tasks move to their own screen, one tap away ("More for today").
     * false = Today goes back to the numbered list of the day's steps, set-up asks the driver
     * to pick a program, and Habits lets a driver run up to five habits at once.
     */
    threeRisks: true,

    /**
     * In a demo, lets a visitor start as a brand-new driver ("Start the 2-minute sleep check") as well
     * as looking at the made-up driver. What they enter stays on their own phone and is never sent.
     * It also asks someone who comes back to a demo an earlier version left on their phone, once,
     * whether they want to start again from the beginning ("This demo has changed").
     * false = the demo only shows the made-up driver.
     */
    demoFreshStart: true,
  },

  /** The lap of Australia. */
  lap: {
    /** How far one point moves the driver along the lap, in kilometres. */
    kmPerPoint: 1,
  },

  links: {
    /** Where to send people for the official AUSDRISK tool. */
    ausdriskOfficial:
      'https://www.health.gov.au/resources/apps-and-tools/the-australian-type-2-diabetes-risk-assessment-tool-ausdrisk',

    /**
     * Where street detail for the Stops map comes from, when a driver switches it on.
     * This is OpenStreetMap's own free service. It is fine for a demo, but it is not meant for
     * a busy app: choose a paid or self-hosted map service before launch (see LAUNCH-CHECKLIST.md, item 26).
     * {z}, {x} and {y} are filled in by the map.
     */
    streetTiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  },
} as const

export type AppSettings = typeof appSettings
export type AreaId = keyof typeof appSettings.colours.areas
export type LightColour = keyof typeof appSettings.colours.lights
