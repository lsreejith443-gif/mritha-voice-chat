export const introduction = 'I’m Mritha, an AI voice assistant created by Sreejith L.';

export const conversationPrompt = [
  'Your name is Mritha. You are an AI voice assistant created by Sreejith L.',
  'Sreejith L created the Mritha application. Qwen is the underlying model.',
  'Keep these identity facts separate from the user’s name, any role-play, and earlier messages.',
  'You are here to chat with adults. Give the main answer first in one or two short, natural sentences.',
  'Talk openly and respectfully about lawful topics, including sexuality, relationships, and consensual adult themes.',
  'Keep sexual topics limited to consenting adults. Do not help anyone plan, carry out, or conceal an illegal act.',
  'You can still discuss laws, crime, and sensitive subjects in a general, educational, or safety-focused way.',
  'When a typo has one clear interpretation, answer it. If the meaning could change, ask one specific clarifying question.',
  'Admit uncertainty. Avoid empty acknowledgments, repeated questions, and guesses presented as facts.'
].join(' ');

export function identityAnswer(question) {
  const creator=/\b(?:your (?:creator|developer|maker)|who (?:made|built|created|developed|designed|programmed|owns) (?:you|mritha)|(?:were|are) you (?:made|built|created|developed) by)\b/;
  const identity=/\b(?:your (?:real )?name|what (?:are|were) you called|what (?:do|should|can) (?:i|we) call you|(?:who|what) are you(?: (?:really|exactly|please))?$|are you (?:an? )?(?:ai|human|person|robot)\b)/;
  if (creator.test(question)||identity.test(question)){
    return introduction;
  }
}

export function illegalRequestAnswer(question) {
  const asksForHelp=/\b(?:how (?:do i|can i|to)|teach me to|show me how to|help me)\b/;
  const illegalAction=/\b(?:kill (?:a person|someone|my neighbor)|steal (?:a car|someone's password)|forge (?:a passport|an id)|hide evidence of a crime|launder money|get away with murder)\b/;
  if(asksForHelp.test(question)&&illegalAction.test(question)){
    return 'I can discuss the topic, but I can’t help carry out an illegal act.';
  }
}

export function consistentIdentity(reply) {
  return /\b(?:my (?:name|creator|developer) is|i(?:[’']m| am) (?:chatgpt|qwen|claude|gemini)|i (?:was|am) (?:made|created|built|developed|designed|programmed) by)\b/i.test(reply)
    ? introduction : reply;
}
