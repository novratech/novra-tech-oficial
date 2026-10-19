// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://novratech.com.br',
  build: {
    inlineStylesheets: 'auto',
  },
  compressHTML: true,
  // o painel saiu do endereço antigo; quem tinha o link salvo cai no novo
  redirects: { '/painel-nvr-7kq2x9m4': '/painel' },
  devToolbar: { enabled: false },
});
