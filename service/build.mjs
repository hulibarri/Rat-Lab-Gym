import { build } from 'esbuild';
await build({
  entryPoints:['account-api.mjs'],bundle:true,minify:true,
  platform:'node',target:'node24',format:'esm',external:['pg-native'],
  banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},
  outfile:'index.mjs'
});
