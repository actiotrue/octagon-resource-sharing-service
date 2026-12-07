<script setup lang="ts">
useHead({
  title: 'Вход — СБР',
})

definePageMeta({
  middleware: 'guest',
})

const { login } = useAuth()
const email = ref('')
const password = ref('')
const pending = ref(false)
const errorMessage = ref('')

async function submit() {
  if (pending.value) {
    return
  }

  errorMessage.value = ''

  if (!email.value.trim() || !password.value) {
    errorMessage.value = 'Заполните email и пароль.'
    return
  }

  pending.value = true

  try {
    await login({ email: email.value.trim(), password: password.value })
    await navigateTo('/spaces')
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Не удалось войти. Проверьте email и пароль.')
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AuthPanel
    eyebrow="Вход"
    title="С возвращением"
    lead="Войдите, чтобы бронировать ресурсы, приглашать коллег и управлять своими мероприятиями."
  >
    <form @submit.prevent="submit">
      <label class="form-field">
        <span class="form-label">Email</span>
        <input
          v-model="email"
          class="form-input"
          type="email"
          name="email"
          autocomplete="email"
          placeholder="you@example.com"
          required
        />
      </label>

      <label class="form-field">
        <span class="form-label">Пароль</span>
        <input
          v-model="password"
          class="form-input"
          type="password"
          name="password"
          autocomplete="current-password"
          placeholder="Введите пароль"
          required
        />
      </label>

      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

      <div class="form-actions">
        <UiButton type="submit" :disabled="pending">{{ pending ? 'Входим…' : 'Войти' }}</UiButton>
        <NuxtLink to="/register" class="form-link">Нет аккаунта? Зарегистрироваться</NuxtLink>
      </div>
    </form>
  </AuthPanel>
</template>
