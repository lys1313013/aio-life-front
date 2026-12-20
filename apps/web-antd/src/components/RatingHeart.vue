<script setup lang="ts">
defineProps<{ filled: boolean }>();
</script>

<template>
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    class="shrink-0"
    :class="filled ? 'text-[#ef334e]' : 'text-muted-foreground'"
  >
    <path
      d="M12 21.5C10.9 21.5 1.3 14.4 1.3 8.3C1.3 2 8.9 0.1 12 5C15.1 0.1 22.7 2 22.7 8.3C22.7 14.4 13.1 21.5 12 21.5Z"
      :fill="filled ? 'currentColor' : 'none'"
      :stroke="filled ? 'none' : 'currentColor'"
      stroke-width="1.8"
      stroke-linejoin="round"
    />
  </svg>
</template>
