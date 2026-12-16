<script setup lang="ts">
import { Badge } from '@/components/ui/badge'
</script>

<template>
  <section>
    <div class="flex justify-around flex-col lg:flex-row my-8 mx-4">
      <!-- Left Column -->
      <div class="left-column">
        <!-- Shows the current location and decode its city and province -->
        <Badge variant="outline"> City, Province </Badge>

        <!-- Texts -->
        <div class="texts">
          <h1>Services comes to town</h1>
          <p>Find trusted local repair shops and software specialists, nearby you.</p>
        </div>

        <!--
        Search field to search a device, service, or vendors,
        Avail a service
      -->
        <div class="actionable-fields">
          <div class="search-field">
            <input
              type="text"
              name="search"
              id="search-input"
              placeholder="Search a device, service, or shop."
            />
            <button>Search</button>
          </div>
          <button>Avail a service</button>
        </div>
      </div>

      <!-- Right Column -->
      <div class="right-column">
        <img src="#" alt="Graphics here" />
      </div>
    </div>
  </section>
</template>
