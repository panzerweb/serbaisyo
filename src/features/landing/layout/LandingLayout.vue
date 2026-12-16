<script setup lang="ts">
import { RouterView } from 'vue-router'
import LandingHeader from './LandingHeader.vue'
import LandingFooter from './LandingFooter.vue'
</script>

<template>
  <div class="flex min-h-screen flex-col bg-white">
    <LandingHeader />

    <main class="flex-1">
      <RouterView />
    </main>

    <!-- LandingFooter will be added here -->
    <LandingFooter />
  </div>
</template>
