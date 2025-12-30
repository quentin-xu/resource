import { register, start } from './router.js'
import home from './pages/home.js'

for (const m of [home]) register(m)
start()
