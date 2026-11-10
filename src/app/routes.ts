/** `/admin` → demo admin panel (phase 5). vercel.json and Vite both fall back to index.html for it. */
export const isAdminPath = (path: string) => /^\/admin\/?$/.test(path);
