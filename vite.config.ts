import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const removeCrossorigin = () => ({
  name: 'remove-crossorigin',
  transformIndexHtml(html: string) {
    return html.replace(/crossorigin/g, '');
  }
})

export default defineConfig({
  plugins: [react(), removeCrossorigin()],
  base: './', 
})
