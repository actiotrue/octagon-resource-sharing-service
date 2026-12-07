// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@baptistecrouzet/nuxt-oxlint', '@nuxt/icon/module'],
  runtimeConfig: {
    sessionPassword: '',
  },
  oxlint: {
    checker: true,
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['@fontsource-variable/nunito-sans', '~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'ru' },
      title: 'СБР — сервис бронирования ресурсов',
      meta: [
        {
          name: 'description',
          content:
            'Бронируйте пространства, технику и специалистов в одном сервисе: выбирайте время, приглашайте коллег и избегайте пересечений.',
        },
        { name: 'theme-color', content: '#43716B' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },
})
