import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {releaseVersion} from './src/release';
export default defineConfig({plugins:[react(),{
  name: 'si-bms-release',
  generateBundle() {
    this.emitFile({type:'asset',fileName:'version.json',source:JSON.stringify({version:releaseVersion})+'\n'});
  }
}],base:'./'});
