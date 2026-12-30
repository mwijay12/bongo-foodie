/**
 * Story pacing, measured in viewport heights of scroll: one full orbit
 * around the word is one day in Dar. Kept free of three.js so the home page
 * can know the shape of the story without downloading the city.
 */
export const STORY = { hold: 0.2, travel: 0.9, rest: 0.6, chapters: 4 };
export const SEG = STORY.travel + STORY.rest;
export const STORY_END = STORY.hold + SEG * STORY.chapters;
export const chapterRest = (i: number) => STORY.hold + SEG * i + STORY.travel + 0.12;
