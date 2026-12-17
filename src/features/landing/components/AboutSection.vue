<script setup lang="ts">
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Button } from '@/components/ui/button'
import { VirusIcon, Toolbox, CodeXml, TvMinimalPlay, type LucideIcon } from '@lucide/vue'

interface ApplicationOfferings {
  icon: LucideIcon
  label: string
  content: string
}

const applicationOffers: ApplicationOfferings[] = [
  {
    icon: Toolbox,
    label: 'Hardware Services',
    content: 'Phone repair, Laptop repair, Desktop repair',
  },
  {
    icon: CodeXml,
    label: 'Software Services',
    content: 'Web development, Web design, Mobile development',
  },
  {
    icon: TvMinimalPlay,
    label: 'Multimedia',
    content: 'UI/UX Design, Graphic designing, Shirt printing, Jersey printing, Tarpaulin printing',
  },
  {
    icon: VirusIcon,
    label: 'Cybersecurity',
    content: 'Penetration testing, Secure Code Reviews, Malware removal, Vulnerability scanning',
  },
]
</script>

<template>
  <section class="relative flex min-h-[80vh] items-center overflow-hidden py-12 lg:py-20">
    <div class="mx-auto w-full max-w-7xl px-6 lg:px-8">
      <div class="grid grid-cols-1 items-start gap-12 lg:grid-cols-2 lg:gap-16">
        <!-- Left Column -->
        <div class="left-column">
          <div class="space-y-5">
            <h1 class="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl">
              Your needs, our care
            </h1>
            <p class="max-w-lg text-base leading-relaxed text-muted-foreground md:text-lg">
              Serbaisyo is developed to ensure that your needs are taken care of. A fast and easy
              request for services such as phone, laptop, PC repairs, and even software to web
              development services. Become immersed in our seamless end-to-end tracking of your
              concern from start to finish, and may we provide you with utmost reliability.
            </p>
          </div>
        </div>
        <!-- Right Column -->
        <div class="right-column space-y-4">
          <Item variant="outline" v-for="(offer, index) in applicationOffers" :key="index">
            <ItemMedia variant="icon">
              <component :is="offer.icon" class="size-6" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle class="text-base font-bold md:text-xl">
                {{ offer.label }}
              </ItemTitle>
              <ItemDescription class="md:text-md">
                {{ offer.content }}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button size="sm" variant="default" class="py-6"> View Vendors </Button>
            </ItemActions>
          </Item>
        </div>
      </div>
    </div>
  </section>
</template>
