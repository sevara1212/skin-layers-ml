import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const ABOUT = 'Clickable preview of a nail salon booking app in Russian and Uzbek, with sample data. Switch between the client side (pick services, pick a time, book) and the master side (day agenda, clients, report, prices and hours). Cream and rose phone layout, similar to Fresha.';

export default defineConfig(({ mode }) => ({
  // One self-contained index.html. MODE demo: fake backend, runs anywhere, also inside Telegram.
  // MODE artifact: the same without Telegram's script, for pages that may not load it.
  plugins: [preact(), viteSingleFile(), ...(mode === 'artifact' ? [{ name: 'no-telegram', transformIndexHtml: (h: string) => h.replace(/<script src="https:\/\/telegram[^>]*><\/script>\n/, '').replace('</title>', `</title>\n<meta name="claude:search" content="${ABOUT}">`) }] : [])],
  define: { __FRAME__: JSON.stringify(mode === 'artifact' ? 'app.html' : '?app'), __DEMO__: JSON.stringify(mode === 'demo' || mode === 'artifact') },
}));
