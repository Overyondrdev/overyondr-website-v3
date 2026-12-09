// Home page content. Copy is taken as-is from the V3 design canvas ("Homepage V3 — Be Here Now", December 2026).
// Photos replace the design's illustrations (owner's request, 8 Dec 2026); see README "Photography".
// Never invent quotes, statistics or legal facts: every figure here is in the design and has a source listed in
// README "Claims to verify".
import type { ImageMetadata } from 'astro';
import classroom from '../assets/images/classroom-desk-pouch.jpg';
import flatLay from '../assets/images/pouch-flat-lay.jpg';
import unlockStation from '../assets/images/unlock-station-hallway.jpg';
import studentsWalkway from '../assets/images/students-walkway.jpg';
import lockerPouch from '../assets/images/locker-pouch.jpg';
import unlockingBase from '../assets/images/pouch-unlocking-base.jpg';
import studentUnlocking from '../assets/images/student-unlocking.jpg';
import smileSealing from '../assets/images/smile-sealing-pouch.jpg';
import backpackBench from '../assets/images/backpack-bench.jpg';
import lockerCelebration from '../assets/images/locker-celebration.jpg';
// PLACEHOLDER concert photos (owner's request, 9 Dec 2026): not Yondr photography. Swap them for licensed Yondr
// photos before any public launch; README "Placeholder concert photos" lists each file and where it is used.
import crowdFromStage from '../assets/images/placeholder-concert-crowd-from-stage.jpg';
import festivalNight from '../assets/images/placeholder-festival-stage-night.jpg';
import hallBalconies from '../assets/images/placeholder-concert-hall-balconies.jpg';
import singerPurple from '../assets/images/placeholder-singer-purple-lights.jpg';
import festivalGlow from '../assets/images/placeholder-festival-crowd-glow.jpg';
import bandFromStage from '../assets/images/placeholder-band-from-stage.jpg';
import fansAtBarrier from '../assets/images/placeholder-fans-at-barrier.jpg';
import singerReaching from '../assets/images/placeholder-singer-reaching-fans.jpg';
import festivalSunset from '../assets/images/placeholder-festival-sunset-crowd.jpg';
import festivalDancing from '../assets/images/placeholder-festival-dancing-sun.jpg';
import crowdClapping from '../assets/images/placeholder-crowd-clapping-stage.jpg';
import heartHands from '../assets/images/placeholder-heart-hands-crowd.jpg';
import performerBacklit from '../assets/images/placeholder-performer-backlit.jpg';
import confettiCrowd from '../assets/images/placeholder-confetti-crowd.jpg';

export interface Photo {
  src: ImageMetadata;
  alt: string;
  /** CSS object-position, to keep the subject in frame when the photo is cropped. */
  focus?: string;
}

// ---- PLACEHOLDER concert photos: replace with licensed Yondr photography before any public launch (README
// "Placeholder concert photos"). Alt text describes the scene only: never name people, artists or venues.

/** Hero, Entertainment slide: a different one each time the slide comes round (src/scripts/motion.ts). */
const heroConcerts: Photo[] = [
  {
    src: crowdFromStage,
    alt: 'Seen from the stage, a singer at the microphone faces a packed theater audience clapping with their hands raised',
    focus: '42% 55%',
  },
  {
    src: festivalNight,
    alt: 'A festival crowd at night raises their arms toward an outdoor stage lit with white and blue beams',
    focus: '50% 45%',
  },
  {
    src: hallBalconies,
    alt: 'A full concert hall seen from a balcony, the audience on its feet clapping as a band plays on a smoky, spotlit stage',
    focus: '38% 50%',
  },
  {
    src: singerPurple,
    alt: 'A singer with an electric guitar performs under purple and amber lights while fans at the front reach up and clap',
    focus: '52% 40%',
  },
  {
    src: festivalGlow,
    alt: 'A festival crowd seen from behind, silhouetted against a glowing stage and beams of light through the haze',
    focus: '50% 50%',
  },
  {
    src: bandFromStage,
    alt: 'A band plays, seen from the side of the stage, to a packed audience clapping under beams of light',
    focus: '50% 50%',
  },
];

/** Entertainment card: a slow cross-fade through these (none repeats a hero photo). */
const cardConcerts: Photo[] = [
  {
    src: fansAtBarrier,
    alt: 'Fans lean on the front barrier at a concert, laughing and singing along with their hands in the air',
    focus: '50% 40%',
  },
  {
    src: singerReaching,
    alt: 'A singer leans down from the stage to reach the outstretched hands of fans singing at the front barrier',
    focus: '40% 40%',
  },
  {
    src: festivalSunset,
    alt: 'An open-air concert at dusk: a woman on someone’s shoulders raises her arms toward the lit stage',
    focus: '50% 45%',
  },
  {
    src: festivalDancing,
    alt: 'People dance and laugh in the sun on the grass in front of an outdoor festival stage',
    focus: '50% 50%',
  },
  {
    src: crowdClapping,
    alt: 'Audience members clap above their heads as a band plays on a stage lit blue and gold',
    focus: '50% 45%',
  },
];

/** A link the design leaves without a destination (href="#"): the page shows a short note instead of navigating. */
export const SOON = '#';

export const nav = [
  { label: 'How Yondr Works', href: '#how' },
  { label: 'Find Your Space', href: '#spaces' },
  { label: 'About', href: SOON },
  { label: 'Products', href: SOON },
  { label: 'Research', href: SOON },
  { label: 'In the News', href: '#news' },
];

export const slides: (Photo & { label: string; tagline: string; giveback: string; frames?: Photo[] })[] = [
  {
    ...heroConcerts[0],
    frames: heroConcerts,
    label: 'Entertainment · At the show',
    tagline: 'It’s just a better show.',
    giveback:
      'Yondr gives fans back the live moment, and artists back their audience. We help venues create device-free shows that actually work.',
  },
  {
    src: classroom,
    alt: 'Students work together around classroom desks, one smiling as she writes, with a sealed Yondr pouch on the desk',
    focus: '50% 55%',
    label: 'Education · In class',
    tagline: 'It’s just a better way to learn.',
    giveback:
      'Yondr gives students back their focus, and teachers back their classroom. We help schools create device-free days that actually work.',
  },
  {
    src: flatLay,
    alt: 'A Yondr pouch laid out beside a phone, earbuds, keys and a smartwatch',
    focus: '50% 50%',
    label: 'Courtrooms · In court',
    tagline: 'It’s just a safer, fairer courtroom.',
    giveback:
      'Yondr gives courtrooms back their security, and every party an equal hearing. We help judges, sheriffs and clerks run device-free proceedings that actually work.',
  },
  {
    src: unlockStation,
    alt: 'A student opens a Yondr pouch at a wall-mounted unlocking station in a school hallway',
    focus: '60% 45%',
    label: 'College & University · Testing centers',
    tagline: 'It’s just a test with integrity.',
    giveback:
      'Yondr gives exams back their integrity, and every student a level playing field. We help colleges, universities and testing centers run device-free exams that actually work.',
  },
];

/** The design's four headline figures. `value` is what the page shows; `to`/`suffix` drive the counter. */
export const stats = [
  { value: '12', to: 12, suffix: '', label: 'Years creating device-free spaces' },
  { value: '3M+', to: 3, suffix: 'M+', label: 'Students in Yondr schools' },
  { value: '20M+', to: 20, suffix: 'M+', label: 'Phones secured at live events' },
  { value: '48', to: 48, suffix: '', label: 'Countries with Yondr spaces' },
];

export const outlets = [
  'NPR',
  'The Washington Post',
  'The Wall Street Journal',
  'CNN',
  'Forbes',
  'Vox',
  'The Atlanta Journal-Constitution',
];

export const beats = [
  {
    eyebrow: 'The experience',
    title: 'More present, together.',
    body: 'When devices are out of the way, people engage more deeply, speak more openly and remember what happened.',
  },
  {
    eyebrow: 'The protection',
    title: 'Moments that belong to the room.',
    body: 'Privacy, consent and the freedom to enjoy what matters. Nothing is confiscated and everyone keeps their phone. The phone isn’t the enemy. It just doesn’t belong in every room.',
  },
  {
    eyebrow: 'The operation',
    title: 'Built to actually work.',
    body: 'Planning, onboarding and staff support, and durable products fit for real, complex environments. It’s what sets Yondr apart.',
    link: { label: 'See how it works', href: '#how' },
    accent: true,
  },
];

export const pillars = [
  {
    eyebrow: 'Planning',
    title: 'Built around your space.',
    body: 'No two rooms run the same way. A dedicated specialist plans your rollout around yours: logistics, policy, crowd flow and everyone it touches.',
  },
  {
    eyebrow: 'Onboarding & staff support',
    title: 'Your team is never on its own.',
    body: 'We onboard and train the people running it, then stay with them after launch: check-ins, troubleshooting and an annual review.',
  },
  {
    eyebrow: 'Durable products',
    title: 'Fit for purpose.',
    body: 'Pouches for phones and laptops, unlock stations and accommodation-ready options, built to stand up to daily use in classrooms, courtrooms and arenas.',
  },
];

export const venues = [
  {
    title: 'Concert venues',
    body: 'For venues, artists and fans: crowd-flow planning from doors to encore, and shows that stay in the room.',
  },
  {
    title: 'Schools',
    body: 'For teachers, students and administrators: bell-to-bell programs with training and support all year.',
  },
  {
    title: 'Courtrooms',
    body: 'For judges, sheriffs and clerks: more security, and more equal justice for everyone in the room.',
  },
  {
    title: 'Testing centers',
    body: 'For colleges, universities, proctors and test-takers: exams with more integrity, and a level field for every student.',
  },
  {
    title: 'Comedy clubs',
    body: 'For comics, clubs and audiences: protect new material and keep the whole room in the joke.',
  },
  {
    title: 'Private events',
    body: 'For hosts and guests: weddings, parties and gatherings where you want presence and focus.',
  },
];

export const spaces = [
  {
    id: 'education',
    eyebrow: 'Education',
    title: 'Be here now, in class.',
    body: 'Give students back a classroom where they can just be kids: present, engaged and free to focus. Teachers get room to teach, and your staff gets a partner all year.',
    stat: { value: '3M+', to: 3, suffix: 'M+', label: 'students in Yondr schools' },
    services: 'Implementation specialist · Staff training · Accommodation-ready pouches · Annual review',
    cta: 'Explore Education',
    photo: {
      src: studentsWalkway,
      alt: 'Three students walk and talk along a brick walkway under garden arches, Yondr pouches on their backpacks',
      focus: '50% 45%',
    } satisfies Photo,
    tone: 'lime',
  },
  {
    id: 'entertainment',
    eyebrow: 'Entertainment',
    title: 'Be here now, at the show.',
    body: 'Protect the magic of the live moment and the artists creating it. Shows where fans are fully in it, without pat-downs, confiscation or friction at the door.',
    stat: { value: '20M+', to: 20, suffix: 'M+', label: 'phones secured at live events' },
    services: 'Crowd-flow planning · Fan communication · Ticketing support · On-site logistics',
    cta: 'Explore Entertainment',
    photo: cardConcerts[0],
    frames: cardConcerts,
    tone: 'moss',
  },
];

/** A band of photos between "Find your space" and the press section (no copy): schools and shows. The concert
 *  photos here are PLACEHOLDERS too (README "Placeholder concert photos"). */
export const filmstrip: Photo[] = [
  {
    src: smileSealing,
    alt: 'A smiling student slides her phone into a Yondr pouch outdoors',
    focus: '40% 55%',
  },
  {
    src: heartHands,
    alt: 'A fan makes a heart shape with their hands toward a hazy, spotlit stage',
    focus: '38% 50%',
  },
  {
    src: lockerPouch,
    alt: 'Open school lockers with backpacks, books and a Yondr pouch on the shelf',
    focus: '50% 50%',
  },
  {
    src: backpackBench,
    alt: 'A backpack with a Yondr pouch laced to the front rests beside a water bottle at a picnic bench',
    focus: '60% 50%',
  },
  {
    src: performerBacklit,
    alt: 'A performer stands backlit on stage in warm haze, a guitar on its stand and banks of lights behind',
    focus: '50% 55%',
  },
  {
    src: studentUnlocking,
    alt: 'A student unlocks a Yondr pouch at a wall-mounted unlocking station beside student artwork',
    focus: '50% 45%',
  },
  {
    src: lockerCelebration,
    alt: 'A hand places a Yondr pouch in a green school locker decorated for graduation',
    focus: '50% 50%',
  },
  {
    src: confettiCrowd,
    alt: 'Confetti fills the air above a concert crowd’s raised hands',
    focus: '50% 60%',
  },
  {
    src: unlockingBase,
    alt: 'An open Yondr pouch next to its unlocking base on a wooden table',
    focus: '50% 40%',
  },
];

/** Press cards: titles from the design; links are the articles V2 cites (src/data/press.ts in overyondr-website-v2). */
export const stories = [
  {
    outlet: 'CNN',
    title: 'Cell Phone Distraction Called ‘Major Problem’',
    url: 'https://www.cnn.com/2024/09/03/us/back-to-school-bans-cell-phones-hoodies-mirrors/index.html',
  },
  {
    outlet: 'The Wall Street Journal',
    title: 'What Does It Take to Stop Checking Your Phone?',
    url: 'https://www.wsj.com/tech/personal-tech/tech-addiction-solution-yondr-phones-1c5629f8',
  },
  {
    outlet: 'Forbes',
    title: 'Meet Yondr, The Startup Helping Schools Ban Cell Phones',
    url: '/files/forbes-yondr.pdf',
  },
];

/**
 * The design's pull quote. It shortens a longer sentence from The Washington Post (17 Mar 2025, wapo.st/4iwcmM2), so
 * the shown text ends with an ellipsis to mark the cut; the full sentence continues "…truly there with the people in
 * the room and not somewhere else". README "Claims to verify".
 */
export const quote = {
  text: 'It’s actually about what happens to everybody when everyone is truly there…',
  source: 'The Washington Post',
  url: 'https://wapo.st/4iwcmM2',
};
