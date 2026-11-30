// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@baptistecrouzet/nuxt-oxlint'],
  oxlint: {
    checker: true, // enable with defaults
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true }
})
