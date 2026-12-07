<script setup lang="ts">
useHead({
  title: 'Регистрация — СБР',
})

const { show } = useNotice()
const name = ref('')
const email = ref('')
const password = ref('')

function submit() {
  if (!name.value.trim() || !email.value.trim() || !password.value) {
    show('Заполните все поля.')
    return
  }

  if (password.value.length < 8) {
    show('Пароль должен содержать не менее 8 символов.')
    return
  }

  show('Регистрация будет подключена на следующем этапе.')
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
        <input v-model="name" class="form-input" type="text" name="name" autocomplete="name" placeholder="Иван Иванов" required />
      </label>

      <label class="form-field">
        <span class="form-label">Email</span>
        <input v-model="email" class="form-input" type="email" name="email" autocomplete="email" placeholder="you@example.com" required />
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

      <div class="form-actions">
        <UiButton type="submit">Зарегистрироваться</UiButton>
        <NuxtLink to="/login" class="form-link">Уже есть аккаунт? Войти</NuxtLink>
      </div>

      <p class="form-note">После подключения авторизации новый аккаунт сразу получит доступ к бронированию.</p>
    </form>
  </AuthPanel>
</template>
