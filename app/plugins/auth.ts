export default defineNuxtPlugin(async () => {
  const { loaded, fetchMe } = useAuth()

  if (!loaded.value) {
    await fetchMe()
  }
})
