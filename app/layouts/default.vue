<template>
  <div class="app-shell">
    <AppNav />

    <main id="main" class="app-shell__main">
      <slot />
    </main>

    <footer class="app-shell__footer">
      <div class="site-container app-shell__footer-inner">
        <p class="app-shell__footer-left">СБР — сервис бронирования общих ресурсов</p>
        <a
          class="app-shell__footer-center"
          href="https://github.com/actiotrue/octagon-resource-sharing-service"
          target="_blank"
          aria-label="GitHub репозиторий"
        >
          <Icon name="uil:github" size="32" />
        </a>
        <p class="app-shell__footer-right">Учебный проект · 2026</p>
      </div>
    </footer>

    <AppNotice />
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100vh;
  flex-direction: column;
}

.app-shell__main {
  flex: 1;
}

.app-shell__footer {
  background: var(--color-primary-dark);
  color: rgba(255, 255, 255, 0.72);
  font-size: 0.85rem;
}

.app-shell__footer-inner {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px 24px;
  padding-block: 24px;
}

.app-shell__footer-left {
  justify-self: start;
  margin: 0;
}

.app-shell__footer-center {
  justify-self: center;
  display: flex;
  color: inherit;
  transition: opacity 0.2s;
}

.app-shell__footer-center:hover {
  opacity: 0.85;
}

.app-shell__footer-right {
  justify-self: end;
  margin: 0;
}

@media (max-width: 640px) {
  .app-shell__footer-inner {
    grid-template-columns: 1fr;
    text-align: center;
  }

  .app-shell__footer-left,
  .app-shell__footer-center,
  .app-shell__footer-right {
    justify-self: center;
  }
}
</style>
