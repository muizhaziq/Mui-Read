import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  // The app keeps its library in the browser (localStorage), so it renders on the client only.
  // Server routes under server/api still run on Vercel as functions.
  ssr: false,
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  app: {
    head: {
      title: 'Easy Read Desk',
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Hard technical documents, rewritten as plain reads for a designer, organised by project.' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600&display=swap' },
      ],
    },
  },
  nitro: {
    // The coverage check can take a minute or two.
    vercel: { functions: { maxDuration: 300 } },
  },
})
