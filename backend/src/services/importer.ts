import { ContentType } from "../models/Content";

export interface ImportedItem {
    type: ContentType;
    title: string;
    link?: string;
    description?: string;
    tags: string[];
    createdAt?: Date;
}

export const parsePocketHtml = (html: string): ImportedItem[] => {
    const items: ImportedItem[] = [];
    const re = /<a\s+[^>]*href="([^"]+)"[^>]*time_added="(\d+)"[^>]*>(.*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null) {
        const link = m[1] || "";
        const timestampStr = m[2];
        const decoded = m[3]?.replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
        const title = (decoded?.slice(0, 200) || link || "Imported Link").trim();
        const timestamp = timestampStr ? parseInt(timestampStr, 10) : NaN;

        const item: ImportedItem = {
            type: "link",
            title,
            tags: [],
        };

        if (link) {
            item.link = link;
        }
        if (!isNaN(timestamp)) {
            item.createdAt = new Date(timestamp * 1000);
        }

        items.push(item);
    }
    return items;
};


export const parseBookmarksHtml = (html: string): ImportedItem[] => {
    const items: ImportedItem[] = [];
    const re = /<DT><A\s+HREF="([^"]+)"\s+[^>]*TAGS="([^"]*)"[^>]*ADD_DATE="(\d+)"[^>]*>(.*?)<\/A>/gi;
    let m: RegExpExecArray | null;

    while ((m = re.exec(html))) {
        const link = m[1] || "";
        const tagsStr = m[2];
        const timestampStr = m[3];   // ADD_DATE
        const titleRaw = m[4];       // title

        const tags = tagsStr
            ? tagsStr.split(",").map((t) => t.trim().toLowerCase().slice(0, 50)).filter(Boolean)
            : [];

        const decoded = titleRaw?.replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
        const title = (decoded?.slice(0, 200) || link || "Imported Link").trim();
        const timestamp = timestampStr ? parseInt(timestampStr, 10) : NaN;

        const item: ImportedItem = {
            type: "link",
            title,
            tags: tags,
        };

        if (link) {
            item.link = link;
        }
        if (!isNaN(timestamp)) {
            item.createdAt = new Date(timestamp * 1000);
        }

        items.push(item);
    }
    return items;
};

export const parseRaindropCsv = (csv: string): ImportedItem[] => {
    return csv
        .split(/\r?\n/)
        .slice(1)
        .filter(Boolean)
        .map((line): ImportedItem => {
            const parts = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
            const title = parts[0] || "";
            const url = parts[1] || "";
            const tags = parts[2];
            const created = parts[3];
            const ts = created ? parseInt(created, 10) : NaN;

            const item: ImportedItem = {
                type: "link",
                title: (title || url || "Imported Link").slice(0, 200),
                tags: tags ? tags.split(",").map((t) => t.trim().toLowerCase().slice(0, 50)).filter(Boolean) : [],
            };

            if (url) {
                item.link = url;
            }
            if (!isNaN(ts)) {
                item.createdAt = new Date(ts * 1000);
            }

            return item;
        })
        .filter((i) => !!i.link && /^https?:\/\//i.test(i.link));
};


export const detectAndParse = (source: string, raw: string): ImportedItem[] =>{
    if(source === "pocket") return parsePocketHtml(raw);
    if(source === "bookmarks") return parseBookmarksHtml(raw);
    if(source === "raindrop" || source === "csv") return parseRaindropCsv(raw);
    return[];
};