export const VERSION = '10';
export const CONTACT = 'girishpawar.connect@gmail.com';
export const mailto = (kind = 'Suggestion') => `mailto:${CONTACT}?subject=${encodeURIComponent(`OCD-PC ${VERSION}: ${kind}`)}&body=${encodeURIComponent(`What happened or what would help?\n\n\n\nSteps to repeat it (for bugs):\n\n\n---\nOCD-PC ${VERSION}\n${navigator.userAgent}\nPlease do not include private file names or contents.`)}`;
