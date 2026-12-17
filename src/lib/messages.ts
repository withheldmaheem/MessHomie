export const REACTIONS = ["like", "heart", "laugh", "sad", "wow"] as const;
export type MessageReaction = (typeof REACTIONS)[number];
export const REACTION_GLYPHS: Record<MessageReaction,string> = {
  like: "👍",
  heart: "❤️",
  laugh: "😂",
  sad: "😢",
  wow: "😮",
};
