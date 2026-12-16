<script setup lang="ts">
// import { ArrowRight } from 'lucide-vue-next'
import { Menu, X, Layers } from 'lucide-vue-next'
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

interface NavigationItem {
  label: string
  routeName: string
}

const route = useRoute()
const isMenuOpen = ref(false)

const navigationItems: NavigationItem[] = [
  {
    label: 'Home',
    routeName: 'home',
  },
  {
    label: 'Vendors',
    routeName: 'browse_vendors',
  },
]

const toggleMenu = (): void => {
  isMenuOpen.value = !isMenuOpen.value
}

const closeMenu = (): void => {
  isMenuOpen.value = false
}

watch(() => route.fullPath, closeMenu)
</script>

<template>
  <header
    class="sticky top-0 z-50 w-full border-b border-slate-200 bg-gray-950 backdrop-blur-lg"
    @keydown.esc="closeMenu"
  >
    <nav
      aria-label="Main navigation"
      class="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8"
    >
      <!-- Brand -->
      <RouterLink
        :to="{ name: 'home' }"
        class="flex shrink-0 items-center gap-2"
        @click="closeMenu"
      >
        <div class="flex size-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <Layers :size="21" aria-hidden="true" />
        </div>

        <span class="text-xl font-bold tracking-tight text-slate-900">
          Serbai<span class="text-emerald-600">syo</span>
        </span>
      </RouterLink>

      <!-- Desktop navigation -->
      <div class="hidden items-center gap-7 lg:flex">
        <RouterLink
          v-for="item in navigationItems"
          :key="item.routeName"
          :to="{ name: item.routeName }"
          class="text-sm font-medium text-slate-600 transition-colors hover:text-emerald-600"
          exact-active-class="!text-emerald-600"
        >
          {{ item.label }}
        </RouterLink>
      </div>

      <!-- Desktop authentication -->
      <div class="hidden items-center gap-3 lg:flex">
        <!-- <RouterLink
          :to="{ name: 'login' }"
          class="rounded-lg px-4 py-2.5 text-sm font-semibold
                 text-slate-700 transition-colors
                 hover:bg-slate-100"
        >
          Sign in
        </RouterLink>

        <RouterLink
          :to="{ name: 'register' }"
          class="inline-flex items-center gap-2 rounded-lg
                 bg-emerald-600 px-5 py-2.5 text-sm
                 font-semibold text-white transition-colors
                 hover:bg-emerald-700"
        >
          Get Started
          <ArrowRight :size="16" aria-hidden="true" />
        </RouterLink> -->
      </div>

      <!-- Mobile hamburger button -->
      <button
        type="button"
        class="inline-flex size-11 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-600 lg:hidden"
        :aria-label="isMenuOpen ? 'Close menu' : 'Open menu'"
        :aria-expanded="isMenuOpen"
        aria-controls="mobile-navigation"
        @click="toggleMenu"
      >
        <X v-if="isMenuOpen" :size="25" aria-hidden="true" />
        <Menu v-else :size="25" aria-hidden="true" />
      </button>
    </nav>

    <!-- Mobile navigation -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 -translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 -translate-y-2"
    >
      <div
        v-show="isMenuOpen"
        id="mobile-navigation"
        class="absolute inset-x-0 top-full max-h-[80dvh] overflow-y-auto border-b border-slate-200 bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden"
      >
        <!-- Mobile navigation links -->
        <div class="flex flex-col gap-1">
          <RouterLink
            v-for="item in navigationItems"
            :key="item.routeName"
            :to="{ name: item.routeName }"
            class="rounded-lg px-4 py-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-emerald-600"
            exact-active-class="!bg-emerald-50 !text-emerald-700"
            @click="closeMenu"
          >
            {{ item.label }}
          </RouterLink>
        </div>

        <!-- Mobile authentication -->
        <div class="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4">
          <!-- <RouterLink
            :to="{ name: 'login' }"
            class="rounded-lg border border-slate-300 px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
            @click="closeMenu"
          >
            Sign in
          </RouterLink>

          <RouterLink
            :to="{ name: 'register' }"
            class="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
            @click="closeMenu"
          >
            Get Started
            <ArrowRight :size="16" aria-hidden="true" />
          </RouterLink> -->
        </div>
      </div>
    </Transition>
  </header>
</template>
