<script setup lang="ts">
import { textStyles } from '@/shared/styles/text_styles'
import { Search, ShieldCheck, Truck, type LucideIcon } from '@lucide/vue'
import {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from '@/components/ui/stepper'

interface HowItWorks {
  step: number
  icon: LucideIcon
  label: string
  content: string
}

const howItWorksSteps: HowItWorks[] = [
  {
    step: 1,
    icon: Search,
    label: 'Find a service',
    content: 'Compare approved shops and see diagnostic fees before you book',
  },
  {
    step: 2,
    icon: Truck,
    label: 'Hand over safely',
    content: 'Choose a pickup or shop visit. A one-time code verifies every transfer.',
  },
  {
    step: 3,
    icon: ShieldCheck,
    label: 'Approve and track',
    content: 'Review the quote before work starts and follow your device back home.',
  },
]
</script>

<template>
  <section class="relative flex min-h-[80vh] items-start overflow-hidden py-12 lg:py-20">
    <div class="mx-auto w-full max-w-7xl px-6 lg:px-8">
      <div class="mb-8">
        <h1 :class="[textStyles.headingOne, 'text-center']">How it works</h1>
      </div>
      <div class="steps-cards flex max-w-full flex-col gap-6">
        <Stepper
          class="flex w-full flex-col items-center justify-center gap-8 md:flex-row md:items-start md:gap-2"
        >
          <StepperItem
            v-for="item in howItWorksSteps"
            :key="item.step"
            :step="item.step"
            class="group relative flex w-full flex-col items-center justify-center"
          >
            <StepperTrigger class="p-0">
              <StepperIndicator v-slot="{ step }" class="size-16 bg-muted [&_svg]:size-8">
                <component :is="item.icon" v-if="item.icon" />
                <span v-else class="text-lg font-semibold">{{ step }}</span>
              </StepperIndicator>
            </StepperTrigger>

            <StepperSeparator
              v-if="item.step !== howItWorksSteps[howItWorksSteps.length - 1]?.step"
              class="absolute left-[calc(50%+38px)] right-[calc(-50%+38px)] top-8 hidden h-0.5 shrink-0 rounded-full bg-muted group-data-[state=completed]:bg-primary md:block"
            />

            <div class="mt-3 flex max-w-xs flex-col items-center gap-1 text-center">
              <StepperTitle :class="[textStyles.headingFour, 'font-bold']">
                {{ item.label }}
              </StepperTitle>
              <StepperDescription :class="[textStyles.description]">
                {{ item.content }}
              </StepperDescription>
            </div>
          </StepperItem>
        </Stepper>
      </div>
    </div>
  </section>
</template>
