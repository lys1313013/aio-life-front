<script setup lang="ts">
defineProps<{
  alt: string;
  night?: boolean;
  src: string;
}>();
</script>

<template>
  <span class="phone">
    <span class="screen" :class="{ night }">
      <span class="status" aria-hidden="true">
        <span>20:45</span>
        <i></i>
        <svg viewBox="0 0 63 12" fill="currentColor">
          <path d="M1 8h3v4H1zM5 6h3v6H5zM9 3h3v9H9zM13 0h3v12h-3z" />
          <path
            d="M20 4q8-7 16 0l-1.8 2q-6-5-12.4 0zm3 3q5-5 10 0l-1.7 1.8q-3.3-3-6.6 0zm3 3q2-2 4 0l-2 2z"
          />
          <rect
            x="40"
            y="1"
            width="20"
            height="10"
            rx="3"
            fill="none"
            stroke="currentColor"
            opacity="0.65"
          />
          <rect x="41.5" y="2.5" width="17" height="7" rx="1.5" />
          <rect x="61" y="4" width="1.5" height="4" rx="0.75" />
        </svg>
      </span>

      <img :src="src" :alt="alt" width="870" height="1716" draggable="false" />
    </span>
  </span>
</template>

<style scoped>
.phone {
  --ink: #191c26;
  --white: #fafbff;

  container-type: inline-size;
  display: block;
  width: 100%;
  height: 100%;
  position: relative;
  border-radius: 16% / 7.8%;
  background: linear-gradient(
    130deg,
    #858482,
    #eceae5 9%,
    #8d8b87 21%,
    #c5c4bf 53%,
    #f0eee8 69%,
    #63636a 92%,
    #d5d5d1
  );
  box-shadow:
    inset 0 0 0 1px #272835b3,
    inset 0 0 0 2px #f3f3f5a3,
    0 2px 4px #06092429,
    0 18px 28px -12px #1e2c6938,
    0 42px 72px -24px #2c386d30;
  text-align: left;
  user-select: none;
}

.phone::before,
.phone::after {
  position: absolute;
  content: '';
  width: 0.8cqw;
  height: 10%;
  border-radius: 2px;
  left: 99.8%;
  top: 33%;
  background: linear-gradient(#717176, #c9cbd0 8%, #9fa0a3 94%, #686768);
}

.phone::after {
  left: -0.5cqw;
  height: 6%;
  top: 24%;
  box-shadow: 0 15cqw #9b9c9f;
}

.screen {
  position: absolute;
  inset: 1.15cqw;
  display: block;
  overflow: hidden;
  color: var(--ink);
  font:
    480 5.1cqw/1.35 -apple-system,
    BlinkMacSystemFont,
    'PingFang SC',
    'Microsoft YaHei',
    sans-serif;
  border-radius: 15cqw;
  border: 1.85cqw solid #0c0d11;
  background: #f0f2f5;
  box-shadow: 0 0 0 0.35cqw #17171c;
}

.screen.night {
  color: var(--white);
  background: #101113;
}

.screen img {
  display: block;
  width: 100%;
  height: auto;
}

.status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  height: 11.5cqw;
  padding: 0 7.5cqw 0 10.5cqw;
  font-size: 4.2cqw;
  font-weight: 650;
  letter-spacing: -0.04em;
}

.status svg {
  width: 18cqw;
  height: 3.5cqw;
}

.status i {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  background: radial-gradient(circle at 70% 34%, #343853, #0e0f13 32%, #050609);
  width: 4.2cqw;
  aspect-ratio: 1;
  border-radius: 50%;
}
</style>
