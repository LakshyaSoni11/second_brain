export interface SampleItem {
    type: "tweet" | "video" | "doc" | "link" | "tag" | "note";
    title: string;
    link?: string;
    description?: string;
    tags: string[];
}

export const SAMPLE_BRAIN: SampleItem[] = [
    { type: "link", title: "How to build a daily reading habit", link: "https://fs.blog/reading-habits/", description: "Practical tactics to read every day, from Farnam Street.", tags: ["habits", "reading"] },
    { type: "video", title: "Why we save things and forget them (RIP tutorial)", link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "A short explainer on knowledge management.", tags: ["second-brain", "pkm"] },
    { type: "doc", title: "The original Second Brain essay", link: "https://fortelabs.com/blog/basboverview/", description: "Building a Second Brain overview.", tags: ["pkm", "method"] },
    { type: "note", title: "My workflow idea", description: "Capture with the bookmarklet, file into one collection, chat with Nuro on Sunday.", tags: ["workflow", "idea"] },
    { type: "tag", title: "pkm", description: "Tag used for my knowledge-management saves.", tags: ["pkm"] },
    { type: "tweet", title: "Momentum > motivation", link: "https://twitter.com/naval/status/1", description: "Systems beat willpower.", tags: ["habits", "quote"] },
];