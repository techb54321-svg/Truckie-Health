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

  /** One line shown under the name on the welcome screen. */
  tagline: 'Small wins for the long haul.',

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
  },

  /** Road safety: the "Are you parked?" check. */
  parkedCheck: {
    /** Ask again if the app has been closed or in the background for this many minutes. */
    askAgainAfterMinutes: 5,
  },

  /** Features that can be switched on or off without touching anything else. */
  features: {
    /**
     * The AUSDRISK diabetes risk questions are Australian Government copyright.
     * true  = the questions are built into the app (needs the department's permission).
     * false = the app links to the official online tool and the driver records their score.
     */
    ausdriskInApp: true,

    /** Show the "Try the demo" button on the welcome screen. */
    demoMode: true,
  },

  /** Where to send people for the official AUSDRISK tool. */
  links: {
    ausdriskOfficial:
      'https://www.health.gov.au/resources/apps-and-tools/the-australian-type-2-diabetes-risk-assessment-tool-ausdrisk',
  },
} as const

export type AppSettings = typeof appSettings
export type AreaId = keyof typeof appSettings.colours.areas
export type LightColour = keyof typeof appSettings.colours.lights
