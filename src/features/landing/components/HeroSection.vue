<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { MapPin, Search, ArrowRight, ShieldCheck, LayoutGrid } from 'lucide-vue-next'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useGeolocation } from '@/features/geolocation/composables/useGeolocation'

const { location, loading, fetchLocation } = useGeolocation()

const searchQuery = ref('')

const popularSearches = ['Laptop Repair', 'Phone Repair', 'Web Development', 'UI/UX Design']

const handleSearch = () => {
  if (!searchQuery.value.trim()) return

  // TODO: Navigate to service search results
  console.log(searchQuery.value)
}

const selectPopularSearch = (service: string) => {
  searchQuery.value = service
  handleSearch()
}

onMounted(() => {
  fetchLocation()
})
</script>

<template>
  <section class="relative flex min-h-[80vh] items-center overflow-hidden py-12 lg:py-20">
    <div class="mx-auto w-full max-w-7xl px-6 lg:px-8">
      <div class="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <!-- Left Column -->
        <div class="flex flex-col items-start gap-6">
          <!-- Current Location -->
          <Badge variant="outline" class="gap-2 rounded-full px-4 py-2 text-sm font-medium">
            <MapPin class="size-4 text-primary" />
            {{ loading ? 'Fetching...' : `${location?.city}, ${location?.state}` }}
          </Badge>

          <!-- Hero Text -->
          <div class="space-y-5">
            <h1 class="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl">
              Local services.

              <span class="block text-primary"> Closer to you. </span>
            </h1>

            <p class="max-w-lg text-base leading-relaxed text-muted-foreground md:text-lg">
              Discover trusted local professionals, from device repairs to digital solutions. Find
              the right service, right where you are.
            </p>
          </div>

          <!-- Search Field -->
          <form
            class="flex w-full max-w-xl flex-col gap-2 rounded-xl border bg-background p-2 shadow-sm sm:flex-row"
            @submit.prevent="handleSearch"
          >
            <div class="relative flex-1">
              <Search
                class="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              />

              <Input
                v-model="searchQuery"
                type="search"
                aria-label="Search services or vendors"
                placeholder="What service do you need?"
                class="h-12 border-none pl-10 shadow-none focus-visible:ring-0"
              />
            </div>

            <Button type="submit" class="h-12 gap-2 rounded-lg px-6">
              Search
              <ArrowRight class="size-4" />
            </Button>
          </form>

          <!-- Popular Searches -->
          <div class="space-y-3">
            <p class="text-sm text-muted-foreground">Popular searches</p>

            <div class="flex flex-wrap gap-2">
              <Button
                v-for="service in popularSearches"
                :key="service"
                variant="outline"
                size="sm"
                class="rounded-full font-normal"
                @click="selectPopularSearch(service)"
              >
                {{ service }}
              </Button>
            </div>
          </div>
        </div>

        <!-- Right Column -->
        <div class="relative">
          <div
            class="relative flex aspect-square items-center justify-center overflow-hidden rounded-3xl bg-primary/5 p-8"
          >
            <img
              src="#"
              alt="Discover local service providers"
              class="h-full w-full object-contain"
            />
          </div>
        </div>
      </div>

      <!-- Value Propositions -->
      <div class="mt-16 grid grid-cols-1 gap-6 border-t pt-8 sm:grid-cols-3">
        <div class="flex items-center justify-center gap-3">
          <ShieldCheck class="size-5 text-primary" />
          <span class="text-sm font-medium"> Trusted service providers </span>
        </div>

        <div class="flex items-center justify-center gap-3">
          <MapPin class="size-5 text-primary" />
          <span class="text-sm font-medium"> Services near you </span>
        </div>

        <div class="flex items-center justify-center gap-3">
          <LayoutGrid class="size-5 text-primary" />
          <span class="text-sm font-medium"> Multiple service categories </span>
        </div>
      </div>
    </div>
  </section>
</template>
