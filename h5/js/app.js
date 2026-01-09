import { register, start } from './router.js'
import home from './pages/home.js'
import book from './pages/book.js'

for (const m of [home, book]) register(m)
start()
