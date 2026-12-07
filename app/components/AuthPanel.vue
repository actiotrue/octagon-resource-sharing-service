<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  lead: string
}>()
</script>

<template>
  <div class="auth-page">
    <div class="site-container auth-page__inner">
      <section class="auth-card surface">
        <NuxtLink to="/" class="auth-card__back">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M13 8H3M7 4L3 8l4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          На главную
        </NuxtLink>

        <p class="eyebrow">{{ eyebrow }}</p>
        <h1 class="auth-card__title">{{ title }}</h1>
        <p class="auth-card__lead">{{ lead }}</p>

        <slot />
      </section>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  padding-block: clamp(36px, 5vw, 76px) clamp(60px, 7vw, 110px);
}

.auth-page__inner {
  display: flex;
  justify-content: center;
}

.auth-card {
  width: min(100%, 620px);
  padding: clamp(26px, 4vw, 48px);
}

.auth-card__back {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 26px;
  color: var(--color-muted);
  font-size: 0.8rem;
  font-weight: 600;
}

.auth-card__back:hover {
  color: var(--color-primary);
}

.auth-card__back svg {
  width: 16px;
  height: 16px;
}

.auth-card__title {
  margin-top: 8px;
  font-size: clamp(1.8rem, 3vw, 2.3rem);
  letter-spacing: -0.02em;
}

.auth-card__lead {
  max-width: 480px;
  margin: 10px 0 28px;
  color: var(--color-muted);
  font-size: 0.94rem;
}

.auth-card form {
  display: grid;
  gap: 16px;
}

@media (max-width: 560px) {
  .auth-card {
    padding: 22px;
  }
}
</style>
