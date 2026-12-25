import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const ABOUT = 'Clickable preview of a nail salon booking app in Russian, with sample data. Switch between the client side (pick services, pick a time, book) and the master side (day agenda, clients, report, prices and hours). Cream and rose phone layout, similar to Fresha.';

// "demo" builds one self-contained HTML file with a fake in-browser backend, for showing the design.
export default defineConfig(({ mode }) => ({
  plugins: [preact(), ...(mode === 'demo' ? [viteSingleFile(), { name: 'no-telegram', transformIndexHtml: (h: string) => h.replace(/<script src="https:\/\/telegram[^>]*><\/script>\n/, '').replace('</title>', `</title>\n<meta name="claude:search" content="${ABOUT}">`) }] : [])],
  define: { __DEMO__: JSON.stringify(mode === 'demo') },
}));
