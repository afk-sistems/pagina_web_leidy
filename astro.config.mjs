// @ts-check
import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  integrations: [vue()],
  output: 'static',
  vite: {
    plugins: [
      {
        // Evita conflicto en volúmenes NTFS montados con ntfs3 en Linux (':' como ADS)
        name: 'fix-ntfs-astro-assets-virtual',
        enforce: 'pre',
        resolveId(id) {
          if (id === 'astro:assets') return '\0astro:assets';
        }
      },
      tailwindcss()
    ]
  },
  image: {
    domains: ['static.leidyinmobiliaria.com']
  }
});
