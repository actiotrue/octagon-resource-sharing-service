<script setup lang="ts">
useHead({
  title: 'Регистрация — СБР',
})

definePageMeta({
  middleware: 'guest',
})

const { register } = useAuth()
const name = ref('')
const email = ref('')
const password = ref('')
const pending = ref(false)
const errorMessage = ref('')

async function submit() {
  if (pending.value) {
    return
  }

  errorMessage.value = ''

  if (!name.value.trim() || !email.value.trim() || !password.value) {
    errorMessage.value = 'Заполните все поля.'
    return
  }

  if (password.value.length < 8) {
    errorMessage.value = 'Пароль должен содержать не менее 8 символов.'
    return
  }

  pending.value = true

  try {
    await register({
      name: name.value.trim(),
      email: email.value.trim(),
      password: password.value,
    })
    await navigateTo('/spaces')
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Не удалось создать аккаунт. Попробуйте ещё раз.')
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AuthPanel
    eyebrow="Регистрация"
    title="Создайте аккаунт"
    lead="Аккаунт нужен, чтобы создавать мероприятия, бронировать ресурсы и получать приглашения."
  >
    <form @submit.prevent="submit">
      <label class="form-field">
        <span class="form-label">Имя и фамилия</span>
        <input
          v-model="name"
          class="form-input"
          type="text"
          name="name"
          autocomplete="name"
          placeholder="Иван Иванов"
          required
        />
      </label>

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
          autocomplete="new-password"
          placeholder="Не менее 8 символов"
          minlength="8"
          required
        />
        <span class="form-hint">Пароль хранится только в виде scrypt-хэша.</span>
      </label>

      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

      <div class="form-actions">
        <UiButton type="submit" :disabled="pending">
          {{ pending ? 'Создаём аккаунт…' : 'Зарегистрироваться' }}
        </UiButton>
        <NuxtLink to="/login" class="form-link">Уже есть аккаунт? Войти</NuxtLink>
      </div>
    </form>
  </AuthPanel>
</template>
