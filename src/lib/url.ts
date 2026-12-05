// 站內網址加上部署子路徑（例如 GitHub Pages 的 /repo/）。一律用 u('/xxx/') 產生站內連結。
export const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const u = (path: string) => BASE + path.replace(/^\//, '');
