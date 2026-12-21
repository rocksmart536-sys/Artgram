import type { RuleSection } from './terms'

/** English version of the rules in terms.ts (same structure and order: keep both in sync). */
export const SECTORS_EN = {
  drawing: { title: 'Drawing and manga', hint: 'Drawings, sketches, manga with chapters. Pages are images.' },
  writing: { title: 'Books and poems', hint: 'Books chapter by chapter (Wattpad-style), poems and texts.' },
}

export const AUTHOR_RULES_EN: RuleSection[] = [
  {
    title: 'Creation and copyright',
    items: [
      'Artgram is open to all creators: artists, manga artists, writers, poets, tutors.',
      'You only publish what you created yourself (drawing, text, story, video).',
      'Forbidden: posting scanned pages of another author’s manga, book or drawing, even with a link or credit. This is theft and the series is removed.',
      'Fan art and fan fiction are accepted if you name the original work in the description and the work is really yours.',
      'Forbidden: copying another author’s text, poem or book, or translating it without their written permission.',
      'If a rights holder or the moderation team asks, the content is removed without notice. In case of repeated abuse, the account may be suspended.',
    ],
  },
  {
    title: 'Manga and drawings',
    items: [
      'A manga series is published chapter by chapter: a chapter is a sequence of pages (JPG, PNG, WebP or GIF images).',
      'Maximum size: 10 MB per image, 80 pages per chapter.',
      'A single drawing or sketch goes in the Hub: one image, a title, a category.',
      'Pages must be in reading order and readable on a phone.',
    ],
  },
  {
    title: 'Books, poems and texts',
    items: [
      'A book is published chapter by chapter, like on Wattpad. You can also attach a PDF, EPUB, DOCX or TXT file (20 MB max).',
      'Poems and short texts go in the Hub: readers can like and comment on them.',
      'You choose the colors and font of your piece, with no effect on others.',
    ],
  },
  {
    title: 'Regular publishing and notifications',
    items: [
      'You can publish a chapter right away, keep it as a draft, or schedule it (for example one chapter a day).',
      'Your followers and the readers who added your series to their library are notified of every release.',
      'Forbidden: publishing then deleting chapters, or publishing empty content, in order to send notifications.',
    ],
  },
  {
    title: 'Tutorials',
    items: [
      'Tutorials are reserved for authors: you show how to draw, color, write…',
      'The video must be yours. Upload it (MP4 or WebM, 40 MB max) or paste the link to your YouTube video.',
      'A tutorial must teach something: no hidden advertising and no unrelated videos.',
    ],
  },
  {
    title: 'Prohibited content',
    items: [
      'Hateful, racist or discriminatory remarks, or content calling for violence.',
      'Sexually explicit content, or content involving minors.',
      'Harassment, threats or invasion of a person’s privacy.',
      'Illegal content or content promoting illegal activities.',
    ],
  },
  {
    title: 'Honesty',
    items: [
      'Don’t pretend to be another author or another person.',
      'No fake accounts and no bought or automated likes or views.',
      'No hidden advertising and no links in titles.',
    ],
  },
  {
    title: 'Responsibility and removal',
    items: [
      'You remain the owner of your work and are responsible for what you publish.',
      'You allow Artgram to distribute it within the app, free of charge for readers.',
      'Artgram may remove content or suspend an account that doesn’t follow these rules.',
      'You can delete your posts at any time.',
    ],
  },
  {
    title: 'Payments',
    items: [
      'There are no payments at the moment.',
      'If revenue features are added later, these terms will be updated and you will have to accept them again.',
    ],
  },
]

export const APP_RULES_EN: RuleSection[] = [
  {
    title: 'Respect',
    items: [
      'Respect other users, including in comments.',
      'No spam, advertising or mass messaging.',
      'No insults or harassment. An author can delete comments on their work.',
    ],
  },
  {
    title: 'Account',
    items: [
      'Your account is linked to your Telegram account.',
      'Everyone can read, like, comment and follow. Publishing requires an author account.',
      'Don’t share your access and don’t sign in on behalf of someone else.',
      'An account that breaks these rules may be blocked or deleted.',
    ],
  },
  {
    title: 'Your information',
    items: [
      'Artgram uses your Telegram name, @username and photo to display your profile.',
      'You can change your name, photo and bio at any time.',
      'These rules may change: the version shown here is the one that applies.',
    ],
  },
]
