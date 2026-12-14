// The Studio's and the CLI's settings. The render script (`scripts/render.ts`) passes the same.
import { Config } from '@remotion/cli/config'
import { webpackOverride } from './src/webpackOverride'

Config.overrideWebpackConfig(webpackOverride)
// The sound of the films with a voice (`vo/README.md`); the folder is made, so it may not be there.
// `pnpm studio:music` gives the Studio the tracks of `music/` instead.
Config.setPublicDir(
  process.env.MOVEINLY_STUDIO === 'music' ? 'music' : 'vo/out',
)
// three.js does not draw with Chrome's default OpenGL in headless mode (Remotion's docs).
Config.setChromiumOpenGlRenderer('angle')
Config.setVideoImageFormat('png')
Config.setPixelFormat('yuv420p')
Config.setCodec('h264')
