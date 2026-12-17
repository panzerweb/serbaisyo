/*
===========================================================
Using it in your Vue components
For example, in your Serbaisyo landing page:
  <section :class="layoutStyles.section">
    <div :class="layoutStyles.container">
      <h1 :class="textStyles.headingOne">
        Services come to town.
      </h1>

===========================================================
Combining with additional classes
You can still customize individual elements using Vue's array-based class binding.
  <h1 :class="[textStyles.headingOne, 'mb-6 text-primary']">
    Services come to town.
  </h1>

===========================================================
Since you're using shadcn-vue, you can also utilize its cn() utility.
  <script setup lang="ts">
  import { cn } from '@/lib/utils'
  import { textStyles } from '@/shared/styles/class_styles'
  </script>

  <template>
    <h1 :class="cn(textStyles.headingOne, 'text-center lg:text-left')">
      Services come to town.
    </h1>
  </template>

*/

// TYPOGRAPHY
export const textStyles = {
  headingOne: 'text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl',

  headingTwo: 'text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl',

  headingThree: 'text-2xl font-semibold tracking-tight sm:text-3xl',

  headingFour: 'text-xl font-semibold',

  body: 'text-sm md:text-base leading-relaxed',

  description: 'text-base md:text-lg leading-relaxed',

  caption: 'text-xs text-muted-foreground',

  label: 'text-sm font-medium',
} as const
