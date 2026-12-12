// The Studio's and the CLI's settings. The render script (`scripts/render.ts`) passes the same.
import { Config } from '@remotion/cli/config'
import { webpackOverride } from './src/webpackOverride'

Config.overrideWebpackConfig(webpackOverride)
// three.js does not draw with Chrome's default OpenGL in headless mode (Remotion's docs).
Config.setChromiumOpenGlRenderer('angle')
Config.setVideoImageFormat('png')
Config.setPixelFormat('yuv420p')
Config.setCodec('h264')
