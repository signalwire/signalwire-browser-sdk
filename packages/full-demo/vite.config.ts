import { defineConfig } from 'vite';

export default defineConfig({
  define: {
    SAT_TOKEN: JSON.stringify(process.env.SAT_TOKEN)
  }
});
