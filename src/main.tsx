import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

window.addEventListener('error', (e) => { document.body.innerHTML += '<div style="color:red; background:white; position:fixed; top:0; left:0; padding:20px; z-index:9999; width:100%; height:100%; overflow:auto;">' + (e.error ? e.error.stack : e.message) + '</div>'; });
const originalConsoleError = console.error;
console.error = function(...args) {
  originalConsoleError.apply(console, args);
  document.body.innerHTML += '<div style="color:red; background:white; position:fixed; top:0; left:0; padding:20px; z-index:9999; width:100%; height:100%; overflow:auto;">CONSOLE ERROR: ' + args.join(' ') + '</div>';
};

import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
