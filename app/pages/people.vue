<script setup lang="ts">
useHead({
  title: 'Люди — СБР',
})

const search = ref('')
const sort = ref<'name' | 'name-desc'>('name')
const { resources, status, error, refresh } = await useResources('person')
const { show } = useNotice()

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle')

const filteredPeople = computed(() => {
  const query = search.value.trim().toLocaleLowerCase('ru')
  const list = resources.value.filter((person) => {
    if (!query) {
      return true
    }

    return (
      person.name.toLocaleLowerCase('ru').includes(query) ||
      person.description.toLocaleLowerCase('ru').includes(query)
    )
  })

  return [...list].sort((a, b) => {
    const result = a.name.localeCompare(b.name, 'ru')
    return sort.value === 'name-desc' ? -result : result
  })
})

const countLabel = computed(() => {
  const count = filteredPeople.value.length
  const mod10 = count % 10
  const mod100 = count % 100

  if (mod10 === 1 && mod100 !== 11) {
    return `${count} специалист`
  }

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} специалиста`
  }

  return `${count} специалистов`
})

function handleAdd() {
  show('Добавление ресурсов появится в админке на следующем этапе.')
}
</script>

<template>
  <AppContent>
    <div class="people-toolbar">
      <label class="people-search">
        <span class="visually-hidden">Поиск специалистов</span>
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="5.75" stroke="currentColor" stroke-width="1.5" />
          <path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
        <input v-model="search" type="search" placeholder="Поиск" autocomplete="off" />
      </label>

      <label class="people-sort">
        <span class="visually-hidden">Сортировка</span>
        <select v-model="sort">
          <option value="name">По алфавиту</option>
          <option value="name-desc">По алфавиту, Я–А</option>
        </select>
        <svg viewBox="0 0 12 8" fill="none" aria-hidden="true">
          <path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </label>

      <UiButton variant="secondary" class="people-add" @click="handleAdd">
        Добавить
        <span aria-hidden="true">+</span>
      </UiButton>
    </div>

    <div class="people-meta">
      <span>{{ countLabel }}</span>
      <button v-if="search" type="button" class="people-reset" @click="search = ''">Сбросить поиск</button>
    </div>

    <div v-if="isLoading" class="people-grid" aria-busy="true">
      <div v-for="index in 4" :key="index" class="person-skeleton" aria-hidden="true">
        <div class="person-skeleton__media" />
        <div class="person-skeleton__body">
          <span class="person-skeleton__title" />
          <span class="person-skeleton__line" />
          <span class="person-skeleton__line person-skeleton__line--short" />
        </div>
      </div>
      <span class="visually-hidden">Загружаем специалистов</span>
    </div>

    <div v-else-if="error" class="people-state surface">
      <h2>Не удалось загрузить специалистов</h2>
      <p>Проверьте подключение к серверу и попробуйте ещё раз.</p>
      <UiButton variant="outline" @click="refresh()">Повторить</UiButton>
    </div>

    <div v-else-if="filteredPeople.length === 0" class="people-state surface">
      <h2>{{ search ? 'Никого не нашли' : 'Пока нет специалистов' }}</h2>
      <p v-if="search">Попробуйте изменить запрос или сбросить поиск.</p>
      <p v-else>Добавьте первого специалиста через панель управления или запустите демо-данные.</p>
      <UiButton v-if="search" variant="outline" @click="search = ''">Сбросить поиск</UiButton>
    </div>

    <div v-else class="people-grid">
      <PersonCard v-for="person in filteredPeople" :key="person.id" :person="person" />
    </div>
  </AppContent>
</template>

<style scoped>
.people-toolbar {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) 250px auto;
  gap: 12px;
  align-items: center;
}

.people-search {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-muted);
  box-shadow: var(--shadow-card);
  transition: border-color 160ms var(--ease-out);
}

.people-search:focus-within {
  border-color: var(--color-primary-soft);
}

.people-search svg {
  width: 19px;
  height: 19px;
  flex: 0 0 auto;
}

.people-search input {
  width: 100%;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 0.88rem;
}

.people-search input::placeholder {
  color: var(--color-subtle);
}

.people-search input::-webkit-search-cancel-button {
  cursor: pointer;
}

.people-sort {
  position: relative;
  display: flex;
  min-height: 44px;
  align-items: center;
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.people-sort select {
  width: 100%;
  height: 44px;
  padding: 0 38px 0 16px;
  border: 0;
  outline: none;
  border-radius: inherit;
  background: transparent;
  font-size: 0.84rem;
  appearance: none;
  cursor: pointer;
}

.people-sort svg {
  position: absolute;
  right: 15px;
  width: 11px;
  height: 7px;
  color: var(--color-muted);
  pointer-events: none;
}

.people-add {
  min-height: 44px;
}

.people-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  color: var(--color-muted);
  font-size: 0.8rem;
}

.people-reset {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font-size: 0.8rem;
  font-weight: 600;
}

.people-reset:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.people-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.person-skeleton {
  display: grid;
  grid-template-columns: 128px minmax(0, 1fr);
  gap: 16px;
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
}

.person-skeleton__media,
.person-skeleton__title,
.person-skeleton__line {
  display: block;
  background: linear-gradient(90deg, var(--color-sage-50), var(--color-sage-100), var(--color-sage-50));
  background-size: 200% 100%;
  animation: person-shimmer 1.4s infinite linear;
}

.person-skeleton__media {
  height: 128px;
  border-radius: var(--radius-sm);
}

.person-skeleton__body {
  display: grid;
  align-content: center;
  gap: 10px;
}

.person-skeleton__title {
  width: 62%;
  height: 16px;
  border-radius: 20px;
}

.person-skeleton__line {
  width: 100%;
  height: 10px;
  border-radius: 20px;
}

.person-skeleton__line--short {
  width: 72%;
}

.people-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: clamp(24px, 3vw, 36px);
}

.people-state h2 {
  font-size: 1.2rem;
}

.people-state p {
  max-width: 520px;
  color: var(--color-muted);
  font-size: 0.92rem;
}

@keyframes person-shimmer {
  from {
    background-position: 200% 0;
  }

  to {
    background-position: -200% 0;
  }
}

@media (max-width: 1100px) {
  .people-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .people-toolbar {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .people-sort {
    grid-column: 1 / -1;
    grid-row: 2;
  }

  .people-add {
    grid-column: 2;
    grid-row: 1;
  }
}

@media (max-width: 480px) {
  .people-toolbar {
    grid-template-columns: 1fr;
  }

  .people-add,
  .people-sort {
    grid-column: auto;
    grid-row: auto;
  }

  .person-skeleton {
    grid-template-columns: 96px minmax(0, 1fr);
  }

  .person-skeleton__media {
    height: 96px;
  }
}
</style>
