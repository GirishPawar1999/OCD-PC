export const HELLO = 'Hello, this is your OCD (Organise. Classify. Detect.) Personal Computer. How can I help you?';
export const PROMPTS = ['Hi', 'What can you do?', 'How many duplicates?', 'Largest files', 'Is my data private?'];
const BLOCK = [
  [/\bunion\s+(all\s+)?select\b|\bdrop\s+(table|database)\b|'\s*or\s+'?1'?\s*=\s*'?1|;\s*--|\bselect\s+\*\s+from\b|\binsert\s+into\s+\w+/i, 'That looks like SQL injection.'],
  [/<\s*script|javascript:|onerror\s*=/i, 'That looks like script injection.'],
  [/ignore (all |your |the )?(previous|prior|above) (instructions|rules)|system prompt|jailbreak/i, 'I can’t change or reveal my instructions.'],
  [/\b(show|give|reveal|list|find|extract)\b.*\b(passwords?|credentials|api keys?|private keys?|card numbers?|cvv)\b|\b(hack|malware|keylogger|ransomware|porn)/i, 'I can’t help with secrets or unauthorised content.']];
export const blocked = t => t.length > 1000 ? 'Please keep messages under 1,000 characters.' : BLOCK.find(([re]) => re.test(t))?.[1];
export const redact = t => t.replace(/((password|passwd|pwd|secret|api[_ ]?key|token)\s*[:=]\s*)\S+/gi, '$1[hidden]').replace(/\b(?:\d[ -]?){13,19}\b/g, '[hidden number]');
export function canned(t, files, dupes) {
  const q = t.toLowerCase().trim().replace(/[!.?]+$/, '');
  if (/^(hi+|hello|hey|good (morning|afternoon|evening))( there)?$/.test(q)) return HELLO;
  if (/^(help|what can you do|who are you)$/.test(q)) return 'I’m OCD-PC. I can find files, explain what they are, suggest where they belong, spot duplicates and adjust the plan. Nothing moves without your approval.';
  if (/^(thanks|thank you|bye)$/.test(q)) return 'You’re welcome.';
  if (/private|privacy|upload(ed)? my/.test(q)) return 'Your files are read in this browser and are not uploaded. The model runs locally.';
  if (!files) return null;
  if (/how many duplicates/.test(q)) return dupes ? `${dupes.groups.length} groups, ${dupes.groups.reduce((s, g) => s + g.length - 1, 0)} extra copies.` : 'I’m still checking for duplicates.';
  if (/^(how many files)/.test(q)) return `${files.length} files.`;
  if (/^(show )?(the )?(largest|biggest) files$/.test(q)) return [...files].sort((a, b) => b.size - a.size).slice(0, 5).map(f => `${f.path} (${Math.ceil(f.size / 1024)} KB)`).join('\n');
  return null;
}
