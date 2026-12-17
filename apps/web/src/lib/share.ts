export const modelUrl = (origin: string, id: string) => `${origin}/m/${id}`;
export const postOnX = (text: string, url: string) => `https://x.com/intent/post?${new URLSearchParams({ text, url })}`;
