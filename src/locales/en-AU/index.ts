/**
 * English (Australia): every word shown on the screens.
 *
 * One file per part of the app. To change a word, edit the matching .json file.
 * To add a language, copy this whole folder, translate the text on the right-hand side
 * of each line (never the names on the left), and add it to src/i18n/index.ts.
 * Health content (tips, thresholds, safety messages) lives in /health-content instead.
 */
import about from './about.json' with { type: 'json' }
import aiData from './aiData.json' with { type: 'json' }
import auth from './auth.json' with { type: 'json' }
import body from './body.json' with { type: 'json' }
import change from './change.json' with { type: 'json' }
import coach from './coach.json' with { type: 'json' }
import common from './common.json' with { type: 'json' }
import consent from './consent.json' with { type: 'json' }
import diabetes from './diabetes.json' with { type: 'json' }
import food from './food.json' with { type: 'json' }
import gp from './gp.json' with { type: 'json' }
import habits from './habits.json' with { type: 'json' }
import lap from './lap.json' with { type: 'json' }
import levels from './levels.json' with { type: 'json' }
import medical from './medical.json' with { type: 'json' }
import more from './more.json' with { type: 'json' }
import nav from './nav.json' with { type: 'json' }
import onboarding from './onboarding.json' with { type: 'json' }
import parked from './parked.json' with { type: 'json' }
import pitstop from './pitstop.json' with { type: 'json' }
import points from './points.json' with { type: 'json' }
import privacy from './privacy.json' with { type: 'json' }
import programs from './programs.json' with { type: 'json' }
import progress from './progress.json' with { type: 'json' }
import roster from './roster.json' with { type: 'json' }
import settings from './settings.json' with { type: 'json' }
import snore from './snore.json' with { type: 'json' }
import stops from './stops.json' with { type: 'json' }
import today from './today.json' with { type: 'json' }
import trophies from './trophies.json' with { type: 'json' }

const enAU = { about, aiData, auth, body, change, coach, common, consent, diabetes, food, gp, habits, lap, levels, medical, more, nav, onboarding, parked, pitstop, points, privacy, programs, progress, roster, settings, snore, stops, today, trophies }

export default enAU
