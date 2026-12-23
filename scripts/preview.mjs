import fs from 'node:fs';
const dir='dist'; const html=fs.readFileSync(dir+'/index.html','utf8'); const js=html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);const css=html.match(/<link[^>]*rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/);if(!js||!css)throw Error('Bundle not found');
const out=html.replace(js[0],()=>'<script type="module">'+fs.readFileSync(dir+'/'+js[1],'utf8').replaceAll('</script','<\\/script')+'</script>').replace(css[0],()=>'<style>'+fs.readFileSync(dir+'/'+css[1],'utf8')+'</style>');
fs.writeFileSync('SI_BMS_Pratinjau.html',out.replace(/<link[^>]+rel="(?:manifest|icon|apple-touch-icon)"[^>]*>/g,''));
