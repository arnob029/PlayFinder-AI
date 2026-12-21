/**
 * Static, non-personal imagery from the supplied high-resolution package (public/images).
 * Every turf, facility and event picture here is generic illustrative artwork. It must never be
 * presented as a verified photograph of a real venue, person or event, and it must never be used
 * as a registered user's profile picture.
 */
const base = "/images";

export const SITE_IMAGES = {
  homeHero: `${base}/homepage/homepage-stadium-hero.jpg`,
  homeCommunity: `${base}/homepage/homepage-football-community-kicker.jpg`,
  aboutHero: `${base}/about/about-stadium-hero.jpg`,
  aboutStory: `${base}/about/about-football-closeup.jpg`,
  aboutBanner: `${base}/about/about-goal-ball-banner.jpg`,
  aboutCommunity: `${base}/about/about-community-team-huddle.jpg`,
  aboutMission: `${base}/about/about-mission-goal-net.jpg`,
  aboutVision: `${base}/illustrations/about-vision-football-silhouettes.png`,
  loginPanel: `${base}/auth/login-football-goal-background.jpg`,
  registerPanel: `${base}/auth/register-football-team-huddle.jpg`,
  authBackdrop: `${base}/auth/auth-blurred-turf-background.jpg`,
  notFound: `${base}/illustrations/not-found-football-pitch-illustration.png`,
  profileCover: `${base}/players/player-profile-turf-cover.jpg`,
  eventCommunityCup: `${base}/events/events-community-cup.jpg`,
  eventSummerFest: `${base}/events/events-summer-football-fest.jpg`,
  playerWelcome: `${base}/dashboard/player/player-dashboard-welcome-football-action.jpg`,
  favourites: `${base}/illustrations/dashboard-favourites-football-illustration.png`,
  ownerFacilityForm: `${base}/dashboard/owner/owner-facility-form-photo.jpg`,
} as const;

/** Generic turf imagery used where a facility has no uploaded photo of its own. */
export const GENERIC_TURF_IMAGES = [
  `${base}/turfs/discover-turf-mirpur.jpg`,
  `${base}/turfs/discover-turf-gulshan.jpg`,
  `${base}/turfs/discover-turf-dhanmondi.jpg`,
  `${base}/turfs/homepage-turf-featured-01.jpg`,
  `${base}/turfs/homepage-turf-featured-02.jpg`,
  `${base}/turfs/homepage-turf-featured-03.jpg`,
] as const;

export const GENERIC_FACILITY_GALLERY = [
  `${base}/facilities/facility-gallery-main.jpg`,
  `${base}/facilities/facility-gallery-01.jpg`,
  `${base}/facilities/facility-gallery-02.jpg`,
  `${base}/facilities/facility-gallery-03.jpg`,
] as const;

export const GENERIC_EVENT_IMAGES = [SITE_IMAGES.eventCommunityCup, SITE_IMAGES.eventSummerFest] as const;

/** Stable pick so the same facility or event always shows the same generic picture. */
export function pickGeneric<T>(items: readonly T[], seed: string): T {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return items[hash % items.length];
}
